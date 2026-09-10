import type { Step, Trigger, WorkflowInput } from "./types";
import { validateCron } from "./scheduler";

const STEP_TYPES = new Set(["http", "email", "condition", "delay", "log", "set"]);
const HTTP_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);
const OPERATORS = new Set([
  "equals",
  "not_equals",
  "contains",
  "greater_than",
  "less_than",
  "is_empty",
  "is_not_empty",
]);

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

function str(v: unknown, field: string, required = false): string {
  if (v === undefined || v === null) {
    if (required) throw new ValidationError(`${field} is required`);
    return "";
  }
  if (typeof v !== "string") throw new ValidationError(`${field} must be a string`);
  if (required && !v.trim()) throw new ValidationError(`${field} is required`);
  return v;
}

function parseTrigger(raw: unknown): Trigger {
  if (!raw || typeof raw !== "object") throw new ValidationError("trigger is required");
  const t = raw as Record<string, unknown>;
  switch (t.type) {
    case "manual":
      return { type: "manual" };
    case "webhook":
      return { type: "webhook" };
    case "schedule": {
      const cron = str(t.cron, "trigger.cron", true).trim();
      const err = validateCron(cron);
      if (err) throw new ValidationError(`Invalid cron "${cron}": ${err}`);
      const timezone = str(t.timezone, "trigger.timezone").trim();
      return timezone ? { type: "schedule", cron, timezone } : { type: "schedule", cron };
    }
    default:
      throw new ValidationError("trigger.type must be manual, schedule or webhook");
  }
}

function parseStep(raw: unknown, i: number): Step {
  const label = `steps[${i}]`;
  if (!raw || typeof raw !== "object") throw new ValidationError(`${label} is invalid`);
  const s = raw as Record<string, unknown>;
  if (typeof s.type !== "string" || !STEP_TYPES.has(s.type)) {
    throw new ValidationError(`${label}.type is not a supported step type`);
  }
  const name = str(s.name, `${label}.name`).trim() || undefined;

  switch (s.type) {
    case "http": {
      const method = String(s.method ?? "GET").toUpperCase();
      if (!HTTP_METHODS.has(method)) throw new ValidationError(`${label}.method is invalid`);
      return {
        type: "http",
        name,
        method: method as Extract<Step, { type: "http" }>["method"],
        url: str(s.url, `${label}.url`, true),
        headers: str(s.headers, `${label}.headers`) || undefined,
        body: str(s.body, `${label}.body`) || undefined,
        saveAs: str(s.saveAs, `${label}.saveAs`).trim() || undefined,
        continueOnError: Boolean(s.continueOnError),
      };
    }
    case "email":
      return {
        type: "email",
        name,
        to: str(s.to, `${label}.to`, true),
        subject: str(s.subject, `${label}.subject`, true),
        body: str(s.body, `${label}.body`),
      };
    case "condition": {
      const operator = String(s.operator ?? "");
      if (!OPERATORS.has(operator)) throw new ValidationError(`${label}.operator is invalid`);
      return {
        type: "condition",
        name,
        left: str(s.left, `${label}.left`, true),
        operator: operator as Extract<Step, { type: "condition" }>["operator"],
        right: str(s.right, `${label}.right`),
      };
    }
    case "delay": {
      const seconds = Number(s.seconds);
      if (!Number.isFinite(seconds) || seconds < 0) {
        throw new ValidationError(`${label}.seconds must be a non-negative number`);
      }
      return { type: "delay", name, seconds: Math.min(seconds, 300) };
    }
    case "log":
      return { type: "log", name, message: str(s.message, `${label}.message`, true) };
    case "set":
      return {
        type: "set",
        name,
        key: str(s.key, `${label}.key`, true).trim(),
        value: str(s.value, `${label}.value`),
      };
    default:
      throw new ValidationError(`${label}.type is not supported`);
  }
}

function parseVars(raw: unknown): Record<string, string> {
  if (raw === undefined || raw === null) return {};
  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new ValidationError("vars must be an object of strings");
  }
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!k.trim()) continue;
    out[k.trim()] = v === null || v === undefined ? "" : String(v);
  }
  return out;
}

export function parseWorkflowInput(raw: unknown): WorkflowInput {
  if (!raw || typeof raw !== "object") throw new ValidationError("Body must be a JSON object");
  const b = raw as Record<string, unknown>;
  const name = str(b.name, "name", true).trim();
  if (name.length > 120) throw new ValidationError("name must be 120 characters or fewer");
  if (!Array.isArray(b.steps)) throw new ValidationError("steps must be an array");
  if (b.steps.length === 0) throw new ValidationError("Add at least one step");
  if (b.steps.length > 50) throw new ValidationError("A workflow can have at most 50 steps");

  return {
    name,
    description: str(b.description, "description").trim(),
    enabled: b.enabled === undefined ? true : Boolean(b.enabled),
    trigger: parseTrigger(b.trigger),
    steps: b.steps.map(parseStep),
    vars: parseVars(b.vars),
    templateId: str(b.templateId, "templateId").trim() || undefined,
  };
}

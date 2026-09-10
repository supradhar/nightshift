import { randomUUID } from "node:crypto";
import { store } from "./store";
import { render, resolveValue, stringify, type Context } from "./template";
import { sendEmail } from "./email";
import type { Run, RunLog, Step, Workflow } from "./types";

const MAX_DELAY_SECONDS = 300;
const HTTP_TIMEOUT_MS = 20_000;

function log(run: Run, level: RunLog["level"], message: string) {
  run.logs.push({ ts: new Date().toISOString(), level, message });
}

function compare(op: Extract<Step, { type: "condition" }>["operator"], l: unknown, r: unknown) {
  const ls = stringify(l);
  const rs = stringify(r);
  switch (op) {
    case "equals":
      return ls === rs;
    case "not_equals":
      return ls !== rs;
    case "contains":
      return ls.toLowerCase().includes(rs.toLowerCase());
    case "greater_than":
      return Number(ls) > Number(rs);
    case "less_than":
      return Number(ls) < Number(rs);
    case "is_empty":
      return ls.trim() === "";
    case "is_not_empty":
      return ls.trim() !== "";
  }
}

function parseHeaders(raw: string | undefined, ctx: Context): Record<string, string> {
  if (!raw?.trim()) return {};
  const rendered = render(raw, ctx);
  try {
    const parsed = JSON.parse(rendered);
    if (parsed && typeof parsed === "object") return parsed as Record<string, string>;
  } catch {
    // fall through to "Key: Value" lines
  }
  const out: Record<string, string> = {};
  for (const line of rendered.split("\n")) {
    const idx = line.indexOf(":");
    if (idx > 0) out[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
  }
  return out;
}

async function runStep(step: Step, ctx: Context, run: Run, index: number): Promise<"continue" | "stop"> {
  const label = step.name?.trim() || `${index + 1}. ${step.type}`;

  switch (step.type) {
    case "log": {
      log(run, "info", `[${label}] ${render(step.message, ctx)}`);
      return "continue";
    }

    case "set": {
      const key = step.key.trim();
      if (!key) throw new Error(`[${label}] variable name is required`);
      const value = render(step.value, ctx);
      (ctx.vars as Record<string, string>)[key] = value;
      log(run, "info", `[${label}] vars.${key} = ${value.slice(0, 200)}`);
      return "continue";
    }

    case "condition": {
      const left = resolveValue(step.left, ctx);
      const right = step.right !== undefined ? resolveValue(step.right, ctx) : undefined;
      const ok = compare(step.operator, left, right);
      log(
        run,
        "info",
        `[${label}] ${stringify(left) || '""'} ${step.operator} ${stringify(right) || '""'} → ${ok ? "pass" : "fail, stopping"}`,
      );
      return ok ? "continue" : "stop";
    }

    case "delay": {
      const seconds = Math.min(Math.max(0, Number(step.seconds) || 0), MAX_DELAY_SECONDS);
      log(run, "info", `[${label}] waiting ${seconds}s`);
      await new Promise((r) => setTimeout(r, seconds * 1000));
      return "continue";
    }

    case "email": {
      const to = render(step.to, ctx).trim();
      if (!to) throw new Error(`[${label}] recipient resolved to empty`);
      const subject = render(step.subject, ctx);
      const text = render(step.body, ctx);
      const result = await sendEmail({ to, subject, text });
      if (result.mode === "mock") {
        log(run, "warn", `[${label}] SMTP not configured — mock delivery to ${to}: "${subject}"`);
        log(run, "info", `[${label}] body preview: ${text.slice(0, 300)}`);
      } else {
        log(run, "info", `[${label}] sent to ${to} (${result.id})`);
      }
      return "continue";
    }

    case "http": {
      const url = render(step.url, ctx).trim();
      if (!/^https?:\/\//i.test(url)) throw new Error(`[${label}] invalid URL: ${url || "(empty)"}`);
      const headers = parseHeaders(step.headers, ctx);
      const body = step.method === "GET" ? undefined : render(step.body ?? "", ctx);
      if (body && !Object.keys(headers).some((h) => h.toLowerCase() === "content-type")) {
        headers["Content-Type"] = "application/json";
      }
      const saveAs = step.saveAs?.trim();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), HTTP_TIMEOUT_MS);
      const started = Date.now();
      try {
        const res = await fetch(url, {
          method: step.method,
          headers,
          body: body || undefined,
          signal: controller.signal,
        });
        const raw = await res.text();
        let data: unknown = raw;
        try {
          data = JSON.parse(raw);
        } catch {
          // keep as text
        }
        if (saveAs) {
          (ctx.steps as Record<string, unknown>)[saveAs] = {
            status: res.status,
            ok: res.ok,
            ms: Date.now() - started,
            data,
          };
        }
        log(
          run,
          res.ok ? "info" : "warn",
          `[${label}] ${step.method} ${url} → ${res.status} in ${Date.now() - started}ms${saveAs ? ` (saved as steps.${saveAs})` : ""}`,
        );
        if (!res.ok && !step.continueOnError) {
          throw new Error(`[${label}] HTTP ${res.status}: ${raw.slice(0, 200)}`);
        }
        return "continue";
      } catch (err) {
        if (!step.continueOnError) throw err;
        const message = err instanceof Error ? err.message : String(err);
        if (saveAs) {
          (ctx.steps as Record<string, unknown>)[saveAs] = {
            status: 0,
            ok: false,
            ms: Date.now() - started,
            data: message,
          };
        }
        log(run, "warn", `[${label}] ${step.method} ${url} failed: ${message} (continuing)`);
        return "continue";
      } finally {
        clearTimeout(timer);
      }
    }
  }
}

export async function executeWorkflow(
  workflow: Workflow,
  opts: { triggeredBy: Run["triggeredBy"]; input?: Record<string, unknown> },
): Promise<Run> {
  const startedAt = new Date();
  const run: Run = {
    id: randomUUID(),
    workflowId: workflow.id,
    workflowName: workflow.name,
    triggeredBy: opts.triggeredBy,
    status: "running",
    startedAt: startedAt.toISOString(),
    input: opts.input ?? {},
    logs: [],
  };
  await store.saveRun(run);

  const ctx: Context = {
    payload: opts.input ?? {},
    vars: { ...workflow.vars },
    steps: {},
    workflow: { id: workflow.id, name: workflow.name },
    run: { id: run.id, startedAt: run.startedAt, triggeredBy: run.triggeredBy },
    now: startedAt.toISOString(),
    today: startedAt.toISOString().slice(0, 10),
  };

  log(run, "info", `Run started (${opts.triggeredBy}) with ${workflow.steps.length} step(s)`);

  try {
    for (let i = 0; i < workflow.steps.length; i++) {
      const outcome = await runStep(workflow.steps[i], ctx, run, i);
      if (outcome === "stop") {
        run.status = "stopped";
        break;
      }
    }
    if (run.status === "running") run.status = "success";
  } catch (err) {
    run.status = "failed";
    run.error = err instanceof Error ? err.message : String(err);
    log(run, "error", run.error);
  }

  const finished = new Date();
  run.finishedAt = finished.toISOString();
  run.durationMs = finished.getTime() - startedAt.getTime();
  log(run, "info", `Run ${run.status} in ${run.durationMs}ms`);

  await store.saveRun(run);
  await store.markRan(workflow.id);
  return run;
}

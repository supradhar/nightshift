import { createJsonDb } from "@/lib/json-db";
import { render, resolveValue, stringify, type Context } from "@/lib/engine/template";
import type { Run, Step, Workflow } from "@/lib/engine/types";
import { newId } from "@/lib/nightshift/ids";

/**
 * Deterministic workflow dry-run simulator, run-diff comparator,
 * and persistent Dead-Letter Queue (DLQ) for failed workflow runs.
 */

export interface SimulatedStepTrace {
  index: number;
  type: Step["type"];
  name: string;
  outcome: "executed" | "halted" | "skipped";
  summary: string;
  renderedPreview?: Record<string, unknown>;
}

export interface SimulationReport {
  workflowId: string;
  workflowName: string;
  finalStatus: "success" | "stopped";
  haltedAtStep?: number;
  steps: SimulatedStepTrace[];
  finalVars: Record<string, unknown>;
  finalStepOutputs: Record<string, unknown>;
  estimatedDurationMs: number;
}

export interface RunComparisonDiff {
  runAId: string;
  runBId: string;
  statusChanged: boolean;
  durationDeltaMs: number | null;
  logCountDelta: number;
  addedMessages: string[];
  removedMessages: string[];
}

export interface DeadLetterEntry {
  id: string;
  workflowId: string;
  workflowName: string;
  runId: string;
  error: string;
  input: Record<string, unknown>;
  attempts: number;
  nextRetryAt: string;
  status: "pending" | "replayed" | "discarded";
  createdAt: string;
}

interface DlqStoreShape {
  items: DeadLetterEntry[];
}

const dlqDb = createJsonDb<DlqStoreShape>("flowforge-dlq.json", () => ({ items: [] }));

function evaluateConditionStep(step: Extract<Step, { type: "condition" }>, ctx: Context): boolean {
  const leftVal = resolveValue(step.left, ctx);
  const rightVal = step.right !== undefined ? resolveValue(step.right, ctx) : "";
  const leftStr = stringify(leftVal);
  const rightStr = stringify(rightVal);

  switch (step.operator) {
    case "equals":
      return leftStr === rightStr;
    case "not_equals":
      return leftStr !== rightStr;
    case "contains":
      return leftStr.toLowerCase().includes(rightStr.toLowerCase());
    case "greater_than":
      return Number(leftStr) > Number(rightStr);
    case "less_than":
      return Number(leftStr) < Number(rightStr);
    case "is_empty":
      return leftStr.trim().length === 0;
    case "is_not_empty":
      return leftStr.trim().length > 0;
  }
}

/**
 * Simulate a workflow without making real HTTP calls, sending emails, or sleeping.
 * Callers can supply `mockResponses` keyed by `saveAs` name or step index.
 */
export function simulateWorkflow(
  workflow: Pick<Workflow, "id" | "name" | "steps" | "vars">,
  inputPayload: Record<string, unknown> = {},
  mockResponses: Record<string, unknown> = {},
): SimulationReport {
  const vars: Record<string, unknown> = { ...(workflow.vars ?? {}) };
  const stepsCtx: Record<string, unknown> = {};
  const ctx: Context = {
    payload: inputPayload,
    vars,
    steps: stepsCtx,
  };

  const traces: SimulatedStepTrace[] = [];
  let haltedAtStep: number | undefined;
  let estimatedDurationMs = 0;

  for (let i = 0; i < workflow.steps.length; i++) {
    const step = workflow.steps[i]!;
    const label = step.name || `${step.type} #${i + 1}`;

    if (haltedAtStep !== undefined) {
      traces.push({
        index: i,
        type: step.type,
        name: label,
        outcome: "skipped",
        summary: `Skipped because condition at step ${haltedAtStep + 1} halted the run`,
      });
      continue;
    }

    switch (step.type) {
      case "set": {
        const val = render(step.value, ctx);
        vars[step.key] = val;
        traces.push({
          index: i,
          type: "set",
          name: label,
          outcome: "executed",
          summary: `vars.${step.key} = ${JSON.stringify(val)}`,
          renderedPreview: { key: step.key, value: val },
        });
        estimatedDurationMs += 2;
        break;
      }
      case "log": {
        const msg = render(step.message, ctx);
        traces.push({
          index: i,
          type: "log",
          name: label,
          outcome: "executed",
          summary: msg,
          renderedPreview: { message: msg },
        });
        estimatedDurationMs += 1;
        break;
      }
      case "delay": {
        traces.push({
          index: i,
          type: "delay",
          name: label,
          outcome: "executed",
          summary: `Simulated delay of ${step.seconds}s (fast-forwarded)`,
        });
        estimatedDurationMs += step.seconds * 1000;
        break;
      }
      case "email": {
        const to = render(step.to, ctx);
        const subject = render(step.subject, ctx);
        const body = render(step.body, ctx);
        traces.push({
          index: i,
          type: "email",
          name: label,
          outcome: "executed",
          summary: `Mock email to ${to || "<empty>"} — "${subject}"`,
          renderedPreview: { to, subject, bodyPreview: body.slice(0, 160) },
        });
        estimatedDurationMs += 120;
        break;
      }
      case "http": {
        const url = render(step.url, ctx);
        const body = step.body ? render(step.body, ctx) : undefined;
        const mockData =
          (step.saveAs && mockResponses[step.saveAs] !== undefined ? mockResponses[step.saveAs] : undefined) ??
          mockResponses[String(i)] ??
          { status: 200, ok: true, body: { simulated: true, url } };
        if (step.saveAs) {
          stepsCtx[step.saveAs] = mockData;
        }
        traces.push({
          index: i,
          type: "http",
          name: label,
          outcome: "executed",
          summary: `${step.method} ${url}${step.saveAs ? ` -> steps.${step.saveAs}` : ""}`,
          renderedPreview: { method: step.method, url, body, mockOutput: mockData },
        });
        estimatedDurationMs += 250;
        break;
      }
      case "condition": {
        const passed = evaluateConditionStep(step, ctx);
        if (!passed) {
          haltedAtStep = i;
          traces.push({
            index: i,
            type: "condition",
            name: label,
            outcome: "halted",
            summary: `Condition failed (${step.left} ${step.operator} ${step.right ?? ""})`,
          });
        } else {
          traces.push({
            index: i,
            type: "condition",
            name: label,
            outcome: "executed",
            summary: `Condition passed (${step.left} ${step.operator} ${step.right ?? ""})`,
          });
        }
        estimatedDurationMs += 2;
        break;
      }
    }
  }

  return {
    workflowId: workflow.id,
    workflowName: workflow.name,
    finalStatus: haltedAtStep !== undefined ? "stopped" : "success",
    haltedAtStep,
    steps: traces,
    finalVars: vars,
    finalStepOutputs: stepsCtx,
    estimatedDurationMs,
  };
}

/** Compare two historical workflow runs to highlight log and duration differences. */
export function diffWorkflowRuns(runA: Run, runB: Run): RunComparisonDiff {
  const msgsA = runA.logs.map((l) => `[${l.level}] ${l.message}`);
  const msgsB = runB.logs.map((l) => `[${l.level}] ${l.message}`);
  const setA = new Set(msgsA);
  const setB = new Set(msgsB);

  return {
    runAId: runA.id,
    runBId: runB.id,
    statusChanged: runA.status !== runB.status,
    durationDeltaMs:
      runA.durationMs !== undefined && runB.durationMs !== undefined
        ? runB.durationMs - runA.durationMs
        : null,
    logCountDelta: runB.logs.length - runA.logs.length,
    addedMessages: msgsB.filter((m) => !setA.has(m)),
    removedMessages: msgsA.filter((m) => !setB.has(m)),
  };
}

export const dlqStore = {
  async list(status?: DeadLetterEntry["status"]): Promise<DeadLetterEntry[]> {
    const d = await dlqDb.read();
    const filtered = status ? d.items.filter((i) => i.status === status) : d.items;
    return [...filtered].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async enqueueFromRun(run: Run): Promise<DeadLetterEntry> {
    return dlqDb.update((d) => {
      const existing = d.items.find((i) => i.runId === run.id);
      if (existing) {
        existing.attempts += 1;
        existing.nextRetryAt = new Date(Date.now() + 60_000 * 2 ** Math.min(5, existing.attempts)).toISOString();
        return existing;
      }
      const item: DeadLetterEntry = {
        id: newId("dlq"),
        workflowId: run.workflowId,
        workflowName: run.workflowName,
        runId: run.id,
        error: run.error ?? "Workflow failed",
        input: run.input ?? {},
        attempts: 1,
        nextRetryAt: new Date(Date.now() + 120_000).toISOString(),
        status: "pending",
        createdAt: new Date().toISOString(),
      };
      d.items.unshift(item);
      if (d.items.length > 250) d.items.length = 250;
      return item;
    });
  },

  async markStatus(id: string, status: DeadLetterEntry["status"]): Promise<DeadLetterEntry | null> {
    return dlqDb.update((d) => {
      const item = d.items.find((i) => i.id === id);
      if (!item) return null;
      item.status = status;
      return item;
    });
  },
};

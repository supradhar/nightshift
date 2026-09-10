import { Cron } from "croner";
import { store } from "./store";
import { executeWorkflow } from "./executor";
import { emailMode } from "./email";
import type { EngineStatus, Workflow } from "./types";

interface SchedulerState {
  jobs: Map<string, { cron: string; job: Cron }>;
  startedAt: string;
}

// Global singleton so dev-mode HMR never spawns duplicate cron jobs.
const g = globalThis as unknown as { __flowforgeScheduler?: SchedulerState };

function state(): SchedulerState {
  if (!g.__flowforgeScheduler) {
    g.__flowforgeScheduler = { jobs: new Map(), startedAt: new Date().toISOString() };
  }
  return g.__flowforgeScheduler;
}

export function validateCron(expr: string): string | null {
  try {
    const job = new Cron(expr, { paused: true });
    const next = job.nextRun();
    job.stop();
    return next ? null : "Expression never fires";
  } catch (err) {
    return err instanceof Error ? err.message : "Invalid cron expression";
  }
}

export function unschedule(workflowId: string) {
  const s = state();
  const existing = s.jobs.get(workflowId);
  if (existing) {
    existing.job.stop();
    s.jobs.delete(workflowId);
  }
}

export function schedule(workflow: Workflow) {
  unschedule(workflow.id);
  if (!workflow.enabled || workflow.trigger.type !== "schedule") return;
  const { cron, timezone } = workflow.trigger;
  if (validateCron(cron)) return;

  const job = new Cron(cron, { timezone: timezone || undefined, protect: true }, async () => {
    const fresh = await store.getWorkflow(workflow.id);
    if (!fresh || !fresh.enabled) {
      unschedule(workflow.id);
      return;
    }
    try {
      await executeWorkflow(fresh, { triggeredBy: "schedule" });
    } catch (err) {
      console.error(`[flowforge] scheduled run failed for ${fresh.name}:`, err);
    }
  });
  state().jobs.set(workflow.id, { cron, job });
}

export async function syncSchedules() {
  const workflows = await store.listWorkflows();
  const live = new Set(workflows.map((w) => w.id));
  for (const id of [...state().jobs.keys()]) {
    if (!live.has(id)) unschedule(id);
  }
  for (const wf of workflows) schedule(wf);
}

export function engineStatus(): EngineStatus {
  const s = state();
  return {
    emailMode: emailMode(),
    startedAt: s.startedAt,
    scheduledJobs: [...s.jobs.entries()].map(([workflowId, { cron, job }]) => ({
      workflowId,
      cron,
      nextRun: job.nextRun()?.toISOString() ?? null,
    })),
  };
}

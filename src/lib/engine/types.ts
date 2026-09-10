export type Trigger =
  | { type: "manual" }
  | { type: "schedule"; cron: string; timezone?: string }
  | { type: "webhook" };

export type TriggerType = Trigger["type"];

export type Step =
  | {
      type: "http";
      name?: string;
      method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
      url: string;
      headers?: string;
      body?: string;
      saveAs?: string;
      /** When true, a non-2xx or network error is recorded but does not fail the run. */
      continueOnError?: boolean;
    }
  | {
      type: "email";
      name?: string;
      to: string;
      subject: string;
      body: string;
    }
  | {
      type: "condition";
      name?: string;
      left: string;
      operator:
        | "equals"
        | "not_equals"
        | "contains"
        | "greater_than"
        | "less_than"
        | "is_empty"
        | "is_not_empty";
      right?: string;
    }
  | { type: "delay"; name?: string; seconds: number }
  | { type: "log"; name?: string; message: string }
  | { type: "set"; name?: string; key: string; value: string };

export type StepType = Step["type"];

export interface Workflow {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  trigger: Trigger;
  steps: Step[];
  /** Static variables available to every run as {{vars.key}} */
  vars: Record<string, string>;
  templateId?: string;
  createdAt: string;
  updatedAt: string;
  lastRunAt?: string;
  runCount: number;
}

export type RunStatus = "running" | "success" | "failed" | "stopped";

export interface RunLog {
  ts: string;
  level: "info" | "warn" | "error";
  message: string;
}

export interface Run {
  id: string;
  workflowId: string;
  workflowName: string;
  triggeredBy: "manual" | "schedule" | "webhook";
  status: RunStatus;
  startedAt: string;
  finishedAt?: string;
  durationMs?: number;
  input: Record<string, unknown>;
  logs: RunLog[];
  error?: string;
}

export interface WorkflowInput {
  name: string;
  description?: string;
  enabled?: boolean;
  trigger: Trigger;
  steps: Step[];
  vars?: Record<string, string>;
  templateId?: string;
}

export interface EngineStatus {
  emailMode: "smtp" | "mock";
  scheduledJobs: { workflowId: string; cron: string; nextRun: string | null }[];
  startedAt: string;
}

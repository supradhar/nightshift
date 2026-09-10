import type { Step, Trigger } from "./engine/types";

export function relativeTime(iso?: string): string {
  if (!iso) return "never";
  const diff = Date.now() - Date.parse(iso);
  const abs = Math.abs(diff);
  const future = diff < 0;
  let value: number;
  let unit: string;
  if (abs < 60_000) {
    value = Math.round(abs / 1000);
    unit = "s";
  } else if (abs < 3_600_000) {
    value = Math.round(abs / 60_000);
    unit = "m";
  } else if (abs < 86_400_000) {
    value = Math.round(abs / 3_600_000);
    unit = "h";
  } else {
    value = Math.round(abs / 86_400_000);
    unit = "d";
  }
  return future ? `in ${value}${unit}` : `${value}${unit} ago`;
}

export function formatDate(iso?: string): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDuration(ms?: number): string {
  if (ms === undefined) return "—";
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export function describeTrigger(trigger: Trigger): string {
  switch (trigger.type) {
    case "manual":
      return "Manual";
    case "webhook":
      return "Webhook";
    case "schedule":
      return describeCron(trigger.cron);
  }
}

const KNOWN_CRONS: Record<string, string> = {
  "* * * * *": "Every minute",
  "*/5 * * * *": "Every 5 minutes",
  "*/10 * * * *": "Every 10 minutes",
  "*/15 * * * *": "Every 15 minutes",
  "*/30 * * * *": "Every 30 minutes",
  "0 * * * *": "Every hour",
  "0 */6 * * *": "Every 6 hours",
  "0 8 * * *": "Daily at 08:00",
  "0 9 * * *": "Daily at 09:00",
  "0 8 * * 1-5": "Weekdays at 08:00",
  "0 9 * * 1-5": "Weekdays at 09:00",
  "0 9 * * 1": "Mondays at 09:00",
  "0 0 1 * *": "1st of each month",
};

export function describeCron(cron: string): string {
  return KNOWN_CRONS[cron.trim()] ?? `Cron: ${cron}`;
}

export const CRON_PRESETS = Object.entries(KNOWN_CRONS).map(([value, label]) => ({ value, label }));

export const STEP_META: Record<Step["type"], { label: string; hint: string }> = {
  email: { label: "Send email", hint: "Deliver a templated email via SMTP" },
  http: { label: "HTTP request", hint: "Call any API or webhook" },
  condition: { label: "Condition", hint: "Stop the run unless a check passes" },
  set: { label: "Set variable", hint: "Compute a value for later steps" },
  delay: { label: "Delay", hint: "Wait up to 5 minutes" },
  log: { label: "Log message", hint: "Write a note to the run log" },
};

export function summarizeStep(step: Step): string {
  switch (step.type) {
    case "email":
      return `to ${step.to}`;
    case "http":
      return `${step.method} ${step.url}`;
    case "condition":
      return `${step.left} ${step.operator.replace(/_/g, " ")}${step.right ? ` ${step.right}` : ""}`;
    case "set":
      return `vars.${step.key}`;
    case "delay":
      return `${step.seconds}s`;
    case "log":
      return step.message;
  }
}

import type { Workflow } from "@/lib/engine/types";
import { analyzeWorkflowDag } from "./dag";
import { parseCronExpression } from "./cron";
import { detectLeakedSecrets } from "@/lib/nightshift/intelligence/guardrails";

/**
 * Static workflow linter catching security, scheduling, and reliability pitfalls
 * before workflows are enabled in production.
 */

export interface WorkflowLintIssue {
  severity: "error" | "warn" | "info";
  code: string;
  stepIndex?: number;
  message: string;
}

export function lintWorkflow(workflow: Pick<Workflow, "name" | "trigger" | "steps" | "vars">): {
  valid: boolean;
  issues: WorkflowLintIssue[];
} {
  const issues: WorkflowLintIssue[] = [];

  if (!workflow.steps.length) {
    issues.push({ severity: "error", code: "empty_steps", message: "Workflow must define at least one step." });
  }

  if (workflow.trigger.type === "schedule") {
    try {
      parseCronExpression(workflow.trigger.cron);
    } catch (err) {
      issues.push({
        severity: "error",
        code: "invalid_cron",
        message: err instanceof Error ? err.message : "Invalid cron expression",
      });
    }
  }

  const dag = analyzeWorkflowDag(workflow);
  for (const diag of dag.diagnostics) {
    issues.push({
      severity: diag.severity,
      code: "dag_diagnostic",
      stepIndex: diag.stepIndex,
      message: diag.message,
    });
  }

  let totalDelaySec = 0;
  workflow.steps.forEach((step, idx) => {
    if (step.type === "delay") {
      totalDelaySec += step.seconds;
      if (step.seconds > 300) {
        issues.push({
          severity: "warn",
          code: "long_delay",
          stepIndex: idx,
          message: `Delay of ${step.seconds}s exceeds recommended 300s cap for synchronous runners.`,
        });
      }
    }

    if (step.type === "http") {
      const secrets = [...detectLeakedSecrets(step.headers ?? ""), ...detectLeakedSecrets(step.body ?? "")];
      if (secrets.length) {
        issues.push({
          severity: "error",
          code: "hardcoded_secret",
          stepIndex: idx,
          message: `Hardcoded secret detected in HTTP step; move credentials into Admin → Secrets vault.`,
        });
      }
      if (!step.url.startsWith("https://") && !step.url.startsWith("{{")) {
        issues.push({
          severity: "warn",
          code: "non_https_url",
          stepIndex: idx,
          message: `HTTP step targets non-HTTPS URL "${step.url}".`,
        });
      }
    }
  });

  if (totalDelaySec > 600) {
    issues.push({
      severity: "warn",
      code: "cumulative_delay",
      message: `Total delay across steps is ${totalDelaySec}s; consider splitting into scheduled stages.`,
    });
  }

  return {
    valid: !issues.some((i) => i.severity === "error"),
    issues,
  };
}

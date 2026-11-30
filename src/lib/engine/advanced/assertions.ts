import type { SimulationReport } from "./replay";

/**
 * Declarative assertion suite for verifying simulated FlowForge workflow behavior.
 */

export type WorkflowAssertion =
  | { type: "final_status"; expected: "success" | "stopped" }
  | { type: "var_equals"; key: string; expected: unknown }
  | { type: "step_outcome"; stepIndex: number; expected: "executed" | "halted" | "skipped" }
  | { type: "max_duration_ms"; maxMs: number };

export interface AssertionOutcome {
  assertion: WorkflowAssertion;
  passed: boolean;
  message: string;
}

export function evaluateWorkflowAssertions(
  report: SimulationReport,
  assertions: WorkflowAssertion[],
): { passed: boolean; outcomes: AssertionOutcome[] } {
  const outcomes: AssertionOutcome[] = assertions.map((a) => {
    switch (a.type) {
      case "final_status": {
        const ok = report.finalStatus === a.expected;
        return {
          assertion: a,
          passed: ok,
          message: ok
            ? `finalStatus == ${a.expected}`
            : `Expected finalStatus ${a.expected}, got ${report.finalStatus}`,
        };
      }
      case "var_equals": {
        const actual = report.finalVars[a.key];
        const ok = actual === a.expected;
        return {
          assertion: a,
          passed: ok,
          message: ok
            ? `vars.${a.key} == ${JSON.stringify(a.expected)}`
            : `Expected vars.${a.key} == ${JSON.stringify(a.expected)}, got ${JSON.stringify(actual)}`,
        };
      }
      case "step_outcome": {
        const step = report.steps.find((s) => s.index === a.stepIndex);
        const ok = step?.outcome === a.expected;
        return {
          assertion: a,
          passed: ok,
          message: ok
            ? `Step #${a.stepIndex + 1} outcome == ${a.expected}`
            : `Expected step #${a.stepIndex + 1} outcome ${a.expected}, got ${step?.outcome ?? "missing"}`,
        };
      }
      case "max_duration_ms": {
        const ok = report.estimatedDurationMs <= a.maxMs;
        return {
          assertion: a,
          passed: ok,
          message: ok
            ? `Duration ${report.estimatedDurationMs}ms <= ${a.maxMs}ms`
            : `Duration ${report.estimatedDurationMs}ms exceeded ${a.maxMs}ms`,
        };
      }
    }
  });

  return {
    passed: outcomes.every((o) => o.passed),
    outcomes,
  };
}

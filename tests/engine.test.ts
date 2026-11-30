import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { evaluateExpression, ExpressionError } from "@/lib/engine/advanced/expr";
import { explainCron, nextCronRuns, parseCronExpression } from "@/lib/engine/advanced/cron";
import { analyzeWorkflowDag } from "@/lib/engine/advanced/dag";
import { diffWorkflowRuns, simulateWorkflow } from "@/lib/engine/advanced/replay";
import { buildConnectorPayload } from "@/lib/engine/advanced/connectors";
import { verifyProviderWebhook } from "@/lib/engine/protocols/webhook-verifier";
import { computeBackoffDelayMs, parseRetryAfterMs } from "@/lib/engine/protocols/retry-policy";
import { instantiateBlueprint } from "@/lib/engine/advanced/templates-library";
import { lintWorkflow } from "@/lib/engine/advanced/step-linter";
import { workflowRateBudget } from "@/lib/engine/advanced/rate-budget";
import { evaluateWorkflowAssertions } from "@/lib/engine/advanced/assertions";
import crypto from "node:crypto";
import type { Run, Workflow } from "@/lib/engine/types";

describe("engine/expr & cron", () => {
  it("evaluates safe expressions, member access, ternary, and built-in functions", () => {
    const scope = {
      payload: { amount: 250, customer: { tier: "Pro", email: "  ALICE@ACME.COM " } },
      items: ["a", "b", "c"],
    };
    assert.equal(
      evaluateExpression('payload.amount >= 200 && contains(lower(trim(payload.customer.email)), "@acme.com")', scope),
      true,
    );
    assert.equal(evaluateExpression('len(items) == 3 ? "ok" : "bad"', scope), "ok");
    assert.throws(() => evaluateExpression("unknownFn(1)", scope), ExpressionError);
  });

  it("parses 5-field cron expressions, explains them, and computes future UTC runs", () => {
    const parsed = parseCronExpression("30 9 * * MON-FRI");
    assert.equal(parsed.hours.has(9), true);
    assert.equal(parsed.daysOfWeek.has(1), true);
    assert.equal(parsed.daysOfWeek.has(0), false);
    assert.ok(explainCron("0 9 * * 1-5").includes("09:00 UTC"));

    const runs = nextCronRuns("*/15 * * * *", 3, new Date("2026-11-30T10:02:00.000Z"));
    assert.equal(runs.length, 3);
    assert.equal(runs[0]?.toISOString(), "2026-11-30T10:15:00.000Z");
  });
});

describe("engine/dag, simulator, linter, assertions & protocols", () => {
  it("analyzes workflow DAGs, simulates runs, and checks assertions", () => {
    const wf: Workflow = {
      id: "wf_1",
      name: "Order Alert",
      description: "",
      enabled: true,
      trigger: { type: "webhook" },
      vars: { env: "prod" },
      createdAt: "2026-11-01T00:00:00Z",
      updatedAt: "2026-11-01T00:00:00Z",
      runCount: 0,
      steps: [
        { type: "http", name: "Fetch", method: "GET", url: "https://api.example.com/data", saveAs: "api" },
        { type: "condition", name: "Check ok", left: "{{steps.api.ok}}", operator: "equals", right: "true" },
        { type: "set", name: "Mark", key: "notified", value: "yes-{{vars.env}}" },
        { type: "log", name: "Log", message: "Done {{vars.notified}}" },
      ],
    };

    const dag = analyzeWorkflowDag(wf);
    assert.equal(dag.valid, true);
    assert.equal(dag.hasCycles, false);
    assert.equal(lintWorkflow(wf).valid, true);

    const sim = simulateWorkflow(wf, {}, { api: { ok: true } });
    assert.equal(sim.finalStatus, "success");
    assert.equal(sim.finalVars.notified, "yes-prod");

    const assertions = evaluateWorkflowAssertions(sim, [
      { type: "final_status", expected: "success" },
      { type: "var_equals", key: "notified", expected: "yes-prod" },
      { type: "max_duration_ms", maxMs: 5000 },
    ]);
    assert.equal(assertions.passed, true);

    const badWf: Workflow = {
      ...wf,
      steps: [{ type: "log", message: "{{steps.missing.val}}" }],
    };
    assert.equal(analyzeWorkflowDag(badWf).valid, false);
  });

  it("diffs runs, builds connector payloads, verifies GitHub/Slack webhooks, and checks budgets", () => {
    const runA: Run = {
      id: "r1",
      workflowId: "wf_1",
      workflowName: "Test",
      triggeredBy: "manual",
      status: "failed",
      startedAt: "2026-11-01T00:00:00Z",
      durationMs: 120,
      input: {},
      logs: [{ ts: "t", level: "error", message: "Timeout" }],
    };
    const runB: Run = {
      ...runA,
      id: "r2",
      status: "success",
      durationMs: 80,
      logs: [{ ts: "t", level: "info", message: "Recovered" }],
    };
    const diff = diffWorkflowRuns(runA, runB);
    assert.equal(diff.statusChanged, true);
    assert.equal(diff.durationDeltaMs, -40);

    const slack = buildConnectorPayload({
      kind: "slack",
      targetUrl: "https://hooks.slack.com/services/T/B/X",
      title: "Alert",
      message: "Service recovered",
    });
    assert.ok(slack.body.includes("Service recovered"));

    const ghSecret = "gh_secret_123";
    const ghBody = '{"action":"opened"}';
    const ghSig = `sha256=${crypto.createHmac("sha256", ghSecret).update(ghBody).digest("hex")}`;
    const headers = new Headers({ "x-hub-signature-256": ghSig });
    assert.equal(verifyProviderWebhook({ provider: "github", rawBody: ghBody, headers, secret: ghSecret }).valid, true);

    assert.equal(parseRetryAfterMs("12"), 12_000);
    assert.equal(
      computeBackoffDelayMs(3, { strategy: "exponential", baseDelayMs: 100, maxDelayMs: 5000, maxAttempts: 5 }),
      400,
    );

    const bpInput = instantiateBlueprint("bp_daily_mrr_digest", {
      metricsUrl: "https://app.example.com/api/metrics?format=json",
      recipient: "founder@example.com",
    });
    assert.equal(bpInput.trigger.type, "schedule");

    workflowRateBudget.reset("wf_budget");
    assert.equal(workflowRateBudget.checkAndConsumeRun("wf_budget", { http: 2, email: 1 }).allowed, true);
  });
});

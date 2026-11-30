import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { v, SchemaValidationError } from "@/lib/platform/validation";
import {
  computeAuditHash,
  decryptSecret,
  encryptSecret,
  maskSecret,
  signWebhookPayload,
  timingSafeEqualText,
  verifyWebhookSignature,
} from "@/lib/platform/crypto";
import { SlidingWindowLimiter, RATE_POLICIES, rateLimitHeaders } from "@/lib/platform/rate-limit";
import { parseCsv, sanitizeCsvCell, serializeCsv } from "@/lib/platform/csv";
import { aggregateRecords, applyQuery, decodeCursor, encodeCursor } from "@/lib/platform/query-engine";
import { createCompanyStageMachine, createOrderStateMachine } from "@/lib/platform/state-machine";
import { LruTtlCache } from "@/lib/platform/cache";
import { computeLineDiff, formatUnifiedDiff } from "@/lib/platform/diff";
import { contrastRatio, passesWcagAa, suggestAccessibleInk } from "@/lib/platform/color-contrast";
import { detectZScoreOutliers, linearTrendSlope, percentileValue, rollingMovingAverage } from "@/lib/platform/metrics-math";
import { evaluateTenantQuotas } from "@/lib/platform/usage-metering";
import { isRestrictedHost, validateOutboundUrl } from "@/lib/platform/http";

describe("platform/validation", () => {
  it("validates nested objects, coerces numbers, and preserves literal enums", () => {
    const Schema = v.object({
      email: v.string().trim().toLowerCase().email(),
      role: v.enumOf(["owner", "operator", "auditor"]),
      limit: v.number().coerce().int().min(1).max(100),
      tags: v.array(v.string().trim().nonEmpty()).default([]),
    });

    const parsed = Schema.parse({
      email: "  Alex@Example.COM ",
      role: "operator",
      limit: "25",
    });

    assert.equal(parsed.email, "alex@example.com");
    assert.equal(parsed.role, "operator");
    assert.equal(parsed.limit, 25);
    assert.deepEqual(parsed.tags, []);
  });

  it("throws SchemaValidationError with path details on invalid input", () => {
    const Schema = v.object({
      profile: v.object({ url: v.string().url() }),
    });
    assert.throws(
      () => Schema.parse({ profile: { url: "ftp://bad.example.com" } }),
      (err: unknown) => err instanceof SchemaValidationError && err.issues[0]?.path.join(".") === "profile.url",
    );
  });
});

describe("platform/crypto", () => {
  it("encrypts and decrypts secrets using AES-256-GCM envelopes", () => {
    const secret = "test-master-secret-32-bytes-long";
    const enc = encryptSecret("re_live_1234567890", secret);
    assert.ok(enc.startsWith("enc:v1:"));
    assert.notEqual(enc, "re_live_1234567890");
    assert.equal(decryptSecret(enc, secret), "re_live_1234567890");
    assert.equal(decryptSecret("legacy-plain", secret), "legacy-plain");
  });

  it("signs and verifies webhook payloads with replay window checks", () => {
    const payload = JSON.stringify({ event: "order.paid", total: 2900 });
    const now = 1_750_000_000;
    const header = signWebhookPayload(payload, "whsec_demo", now);

    const valid = verifyWebhookSignature(payload, header, "whsec_demo", 300, now + 30);
    assert.equal(valid.valid, true);

    const expired = verifyWebhookSignature(payload, header, "whsec_demo", 300, now + 600);
    assert.equal(expired.valid, false);

    const tampered = verifyWebhookSignature('{"event":"hacked"}', header, "whsec_demo", 300, now + 10);
    assert.equal(tampered.valid, false);
  });

  it("compares strings in constant time and masks secrets cleanly", () => {
    assert.equal(timingSafeEqualText("abc123", "abc123"), true);
    assert.equal(timingSafeEqualText("abc123", "abc124"), false);
    assert.equal(maskSecret("sk_live_abcdefgh1234"), "sk_l****1234");
    assert.equal(computeAuditHash("0", "payload").length, 64);
  });
});

describe("platform/rate-limit", () => {
  it("enforces sliding window limits and emits Retry-After headers", () => {
    const limiter = new SlidingWindowLimiter(new Map(), 100);
    const policy = { ...RATE_POLICIES.auth, limit: 2, windowMs: 10_000 };

    const d1 = limiter.check("1.2.3.4", policy, 1000);
    const d2 = limiter.check("1.2.3.4", policy, 2000);
    const d3 = limiter.check("1.2.3.4", policy, 3000);

    assert.equal(d1.allowed, true);
    assert.equal(d2.allowed, true);
    assert.equal(d3.allowed, false);
    assert.equal(rateLimitHeaders(d3)["Retry-After"], "8");

    const d4 = limiter.check("1.2.3.4", policy, 12_000);
    assert.equal(d4.allowed, true);
  });
});

describe("platform/csv", () => {
  it("neutralizes spreadsheet formula prefixes and parses quoted multiline CSV", () => {
    assert.equal(sanitizeCsvCell("=CMD('calc')"), "'=CMD('calc')");
    assert.equal(sanitizeCsvCell("+1234"), "'+1234");

    const csv = serializeCsv(
      ["name", "note"],
      [{ name: "Alice, Inc.", note: "=HYPERLINK(\"http://evil\")" }],
    );
    const parsed = parseCsv(csv);
    assert.equal(parsed.rows.length, 1);
    assert.equal(parsed.rows[0]?.name, "Alice, Inc.");
    assert.ok(parsed.rows[0]?.note?.startsWith("'=HYPERLINK"));
  });
});

describe("platform/query-engine & math & cache", () => {
  it("filters, sorts, paginates with cursors, and aggregates records", () => {
    const items = [
      { id: "1", stage: "won", value: 300 },
      { id: "2", stage: "lead", value: 100 },
      { id: "3", stage: "won", value: 500 },
    ];

    const page = applyQuery(items, {
      filters: [{ field: "stage", op: "eq", value: "won" }],
      sort: [{ field: "value", direction: "desc" }],
      limit: 1,
    });
    assert.equal(page.total, 2);
    assert.equal(page.items[0]?.id, "3");
    assert.equal(page.hasMore, true);
    assert.equal(decodeCursor(page.nextCursor ?? undefined), 1);
    assert.ok(encodeCursor(5).length > 0);

    const aggs = aggregateRecords(items, "stage", [
      { alias: "cnt", op: "count" },
      { alias: "totalValue", op: "sum", field: "value" },
    ]);
    const wonAgg = aggs.find((a) => a.stage === "won");
    assert.equal(wonAgg?.cnt, 2);
    assert.equal(wonAgg?.totalValue, 800);
  });

  it("handles LRU eviction and single-flight getOrLoad", async () => {
    const cache = new LruTtlCache<number>(2, 10_000);
    let loads = 0;
    const [a, b] = await Promise.all([
      cache.getOrLoad("k1", async () => {
        loads += 1;
        return 42;
      }),
      cache.getOrLoad("k1", async () => {
        loads += 1;
        return 42;
      }),
    ]);
    assert.equal(a, 42);
    assert.equal(b, 42);
    assert.equal(loads, 1);

    cache.set("k2", 2, { tags: ["t"] });
    cache.set("k3", 3, { tags: ["t"] });
    assert.equal(cache.get("k1"), undefined);
    assert.equal(cache.invalidateByTag("t"), 2);
  });

  it("computes state machines, diffs, WCAG contrast, quotas, and SSRF checks", () => {
    const order = createOrderStateMachine("pending");
    assert.equal(order.send("PAY", { amountCents: 0 }).transitioned, false);
    assert.equal(order.send("PAY", { amountCents: 1500 }).state, "paid");
    assert.equal(order.send("REFUND", { amountCents: 1500 }).state, "refunded");

    const stage = createCompanyStageMachine("planning");
    assert.equal(stage.send("PROVISION", { hasSite: false }).state, "building");
    assert.equal(stage.send("PUBLISH_SITE", { hasSite: false }).transitioned, false);
    assert.equal(stage.send("PUBLISH_SITE", { hasSite: true }).state, "live");

    const diff = computeLineDiff("a\nb\nc", "a\nx\nc\nd");
    assert.equal(diff.added, 2);
    assert.equal(diff.removed, 1);
    assert.ok(formatUnifiedDiff("a", "b").includes("-a\n+b"));

    assert.equal(passesWcagAa("#111827", "#ffffff"), true);
    assert.equal(suggestAccessibleInk("#111827"), "#ffffff");
    assert.ok((contrastRatio("#000000", "#ffffff") ?? 0) > 20);

    assert.deepEqual(rollingMovingAverage([10, 20, 30], 2), [10, 15, 25]);
    assert.equal(percentileValue([10, 50, 90], 50), 50);
    assert.ok(linearTrendSlope([10, 20, 30]).slope > 9);
    assert.equal(detectZScoreOutliers([10, 10, 10, 10, 10, 10, 10, 10, 100], 2).length, 1);

    const quota = evaluateTenantQuotas("demo", "free", { agent_runs: 15 });
    assert.equal(quota.recommendedUpgradeTier, "standard");

    assert.equal(isRestrictedHost("127.0.0.1"), true);
    assert.equal(isRestrictedHost("169.254.169.254"), true);
    assert.throws(() => validateOutboundUrl("http://localhost:3000/hook"));
  });
});

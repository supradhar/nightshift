import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildLocationTimeSeries,
  computeConversionFunnel,
  detectRatingAnomaly,
  rankLocationsFleet,
  wilsonLowerBound,
} from "@/lib/reviews/analytics/cohort";
import { classifyFeedbackTopics, classifyFeedbackUrgency, triageFeedbackInbox } from "@/lib/reviews/analytics/triage";
import { buildCampaignTrackingUrl, evaluateAbSignificance } from "@/lib/reviews/analytics/campaigns";
import { parseLocationBatchCsv } from "@/lib/reviews/enterprise/qr-batch";
import { buildShareScripts, renderPrintablePosterHtml } from "@/lib/reviews/analytics/qr-poster";
import { calculateSmsSegments, renderSmsScript } from "@/lib/reviews/enterprise/sms-templates";
import { compareLocationToBenchmark, estimateNpsFromDistribution } from "@/lib/reviews/enterprise/benchmarks";
import { evaluateRoutingRules } from "@/lib/reviews/enterprise/routing-rules";
import { renderReputationBadgeSvg } from "@/lib/reviews/enterprise/qr-svg";
import { buildAttributionLeaderboard } from "@/lib/reviews/enterprise/staff-leaderboard";
import type { Feedback, Location, LocationStats, ReviewEvent } from "@/lib/reviews/types";

describe("reviews/analytics & enterprise", () => {
  it("computes Wilson bounds, funnels, anomalies, and fleet ranking", () => {
    assert.ok(wilsonLowerBound(50, 50) > wilsonLowerBound(2, 2));

    const now = new Date("2026-11-30T12:00:00.000Z");
    const events: ReviewEvent[] = [
      { id: "1", locationId: "loc1", type: "view", src: "staff_maya", ts: "2026-11-29T10:00:00Z" },
      { id: "2", locationId: "loc1", type: "rating", rating: 2, src: "staff_maya", ts: "2026-11-29T10:01:00Z" },
      { id: "3", locationId: "loc1", type: "rating", rating: 2, src: "qr", ts: "2026-11-28T10:01:00Z" },
      { id: "4", locationId: "loc1", type: "rating", rating: 1, src: "qr", ts: "2026-11-27T10:01:00Z" },
      { id: "5", locationId: "loc1", type: "rating", rating: 5, src: "qr", ts: "2026-11-10T10:01:00Z" },
      { id: "6", locationId: "loc1", type: "rating", rating: 5, src: "qr", ts: "2026-11-11T10:01:00Z" },
      { id: "7", locationId: "loc1", type: "rating", rating: 5, src: "qr", ts: "2026-11-12T10:01:00Z" },
      { id: "8", locationId: "loc1", type: "google_click", src: "staff_maya", ts: "2026-11-29T10:02:00Z" },
    ];

    const series = buildLocationTimeSeries(events, 7, now);
    assert.equal(series.length, 7);

    const anomaly = detectRatingAnomaly(events, now.getTime());
    assert.equal(anomaly.detected, true);
    assert.equal(anomaly.severity, "alert");

    const stats: LocationStats = {
      views: 100,
      ratings: 40,
      googleClicks: 25,
      feedback: 3,
      average: 4.5,
      distribution: { 1: 1, 2: 1, 3: 3, 4: 10, 5: 25 },
      last7d: { views: 20, ratings: 10, googleClicks: 6 },
      bySource: [],
    };
    const funnel = computeConversionFunnel(stats);
    assert.equal(funnel.overallConversionPct, 25);

    const loc: Location = {
      id: "loc1",
      userId: "u1",
      slug: "oak-cafe",
      name: "Oak Cafe",
      googleReviewUrl: "https://g.page/r/test/review",
      tagline: "How was your visit?",
      accent: "#18181b",
      notifyEmail: "",
      createdAt: "2026-11-01T00:00:00Z",
    };
    const ranked = rankLocationsFleet([{ location: loc, stats }]);
    assert.equal(ranked[0]?.slug, "oak-cafe");

    const board = buildAttributionLeaderboard(events);
    assert.equal(board[0]?.isStaffTag, true);
    assert.equal(board[0]?.displayName, "maya");
  });

  it("triages private feedback, evaluates routing rules, and scores A/B experiments", () => {
    assert.deepEqual(classifyFeedbackTopics("Long wait time and overcharged invoice"), ["wait_time", "pricing", "billing"]);
    assert.equal(classifyFeedbackUrgency({ rating: 1, message: "We are contacting our lawyer" }), "critical");

    const fb: Feedback = {
      id: "fb1",
      locationId: "loc1",
      rating: 2,
      message: "Very slow service and dirty table",
      name: "Pat",
      contact: "pat@example.com",
      ts: "2026-11-01T00:00:00Z",
      resolved: false,
    };
    const inbox = triageFeedbackInbox("Oak Cafe", [fb], Date.parse("2026-11-05T00:00:00Z"));
    assert.equal(inbox.breachedCount, 1);

    const decision = evaluateRoutingRules(
      [{ id: "r1", name: "Cleanliness Escalation", enabled: true, maxRating: 3, topics: ["cleanliness"], assignOwner: "GM", slaHours: 4 }],
      fb,
    );
    assert.equal(decision.assignedOwner, "GM");

    const ab = evaluateAbSignificance({ viewsA: 500, clicksA: 50, viewsB: 500, clicksB: 100 });
    assert.equal(ab.significant95, true);
    assert.equal(ab.winner, "B");
  });

  it("parses bulk CSV locations, builds QR posters, SMS segments, SVG badges, and benchmarks", () => {
    const csv = [
      "name,google_review_url,tagline,notify_email,accent",
      "Valid Shop,https://g.page/r/abc/review,Rate us!,a@b.com,#0f766e",
      "Bad Shop,http://localhost:3000/bad,Test,not-email,#111111",
    ].join("\n");
    const parsed = parseLocationBatchCsv(csv);
    assert.equal(parsed.valid.length, 1);
    assert.equal(parsed.errors.length, 1);

    const loc = { name: "Valid Shop", slug: "valid-shop", tagline: "Rate us!", accent: "#0f766e" };
    assert.equal(buildCampaignTrackingUrl("https://tap.app/", "valid-shop", "Receipt 1"), "https://tap.app/r/valid-shop?src=receipt_1");
    assert.ok(buildShareScripts(loc, "https://tap.app").sms.includes("valid-shop"));
    assert.ok(renderPrintablePosterHtml(loc, "https://tap.app", "a5").includes("Valid Shop"));
    assert.ok(renderReputationBadgeSvg({ businessName: "Valid Shop", averageRating: 4.8, reviewCount: 42 }).includes("4.8"));

    const sms = renderSmsScript("clinic", { businessName: "Oak Clinic", link: "https://tap.app/r/oak" });
    assert.equal(sms.segments.encoding, "GSM-7");
    assert.equal(calculateSmsSegments("Hello 🌍").encoding, "UCS-2");

    assert.equal(estimateNpsFromDistribution({ 1: 0, 2: 0, 3: 0, 4: 2, 5: 8 }), 80);
    const bench = compareLocationToBenchmark(
      { views: 100, ratings: 50, googleClicks: 35, feedback: 1, average: 4.9, distribution: { 1: 0, 2: 0, 3: 1, 4: 4, 5: 45 }, last7d: { views: 10, ratings: 5, googleClicks: 4 }, bySource: [] },
      "salon_spa",
    );
    assert.equal(bench.beatsTopQuartile, true);
  });
});

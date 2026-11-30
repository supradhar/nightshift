import type { Feedback, Location, LocationStats } from "@/lib/reviews/types";
import { computeConversionFunnel, rankLocationsFleet } from "@/lib/reviews/analytics/cohort";
import { triageFeedbackInbox } from "@/lib/reviews/analytics/triage";

/**
 * Multi-location executive reputation digest builder for TapReview Pro fleets.
 */

export interface FleetDigestReport {
  generatedAt: string;
  locationCount: number;
  totalViews: number;
  totalRatings: number;
  totalGoogleClicks: number;
  fleetConversionPct: number;
  weightedAverageRating: number | null;
  unresolvedFeedback: number;
  slaBreachedFeedback: number;
  topLocation: string | null;
  needsAttention: string[];
  markdown: string;
}

export function buildFleetDigestReport(
  entries: Array<{ location: Location; stats: LocationStats; feedback: Feedback[] }>,
): FleetDigestReport {
  const totalViews = entries.reduce((s, e) => s + e.stats.views, 0);
  const totalRatings = entries.reduce((s, e) => s + e.stats.ratings, 0);
  const totalGoogleClicks = entries.reduce((s, e) => s + e.stats.googleClicks, 0);
  const fleetConversionPct = totalViews > 0 ? Math.round((totalGoogleClicks / totalViews) * 100) : 0;

  let weightedSum = 0;
  for (const e of entries) {
    if (e.stats.average !== null) weightedSum += e.stats.average * e.stats.ratings;
  }
  const weightedAverageRating = totalRatings > 0 ? Number((weightedSum / totalRatings).toFixed(2)) : null;

  let unresolvedFeedback = 0;
  let slaBreachedFeedback = 0;
  const needsAttention: string[] = [];

  for (const e of entries) {
    const inbox = triageFeedbackInbox(e.location.name, e.feedback);
    unresolvedFeedback += inbox.unresolvedCount;
    slaBreachedFeedback += inbox.breachedCount;
    const funnel = computeConversionFunnel(e.stats);
    if (e.stats.average !== null && e.stats.average < 4.0) {
      needsAttention.push(`${e.location.name} average rating is ${e.stats.average}★`);
    } else if (inbox.breachedCount > 0) {
      needsAttention.push(`${e.location.name} has ${inbox.breachedCount} SLA-breached feedback item(s)`);
    } else if (e.stats.views >= 20 && funnel.overallConversionPct < 15) {
      needsAttention.push(`${e.location.name} scan-to-Google conversion is ${funnel.overallConversionPct}%`);
    }
  }

  const ranked = rankLocationsFleet(entries.map(({ location, stats }) => ({ location, stats })));
  const topLocation = ranked[0]?.name ?? null;

  const markdown = [
    "# TapReview Fleet Reputation Digest",
    "",
    `- **Locations:** ${entries.length}`,
    `- **Total scans:** ${totalViews} · **Ratings:** ${totalRatings} · **Google clicks:** ${totalGoogleClicks} (${fleetConversionPct}%)`,
    `- **Fleet weighted rating:** ${weightedAverageRating ?? "—"}★`,
    `- **Private feedback queue:** ${unresolvedFeedback} unresolved (${slaBreachedFeedback} SLA breached)`,
    topLocation ? `- **Top ranked location:** ${topLocation}` : null,
    "",
    needsAttention.length ? "## Locations needing attention" : "## Status",
    ...(needsAttention.length
      ? needsAttention.map((item) => `- ${item}`)
      : ["- All locations are tracking cleanly within rating and SLA targets."]),
  ]
    .filter(Boolean)
    .join("\n");

  return {
    generatedAt: new Date().toISOString(),
    locationCount: entries.length,
    totalViews,
    totalRatings,
    totalGoogleClicks,
    fleetConversionPct,
    weightedAverageRating,
    unresolvedFeedback,
    slaBreachedFeedback,
    topLocation,
    needsAttention,
    markdown,
  };
}

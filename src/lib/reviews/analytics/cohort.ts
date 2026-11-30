import type { Location, LocationStats, ReviewEvent } from "@/lib/reviews/types";

/**
 * Multi-location cohort analytics, conversion funnels, Wilson confidence bounds,
 * and rolling anomaly detection for TapReview.
 */

export interface DailyBucket {
  date: string;
  views: number;
  ratings: number;
  googleClicks: number;
  avgRating: number | null;
}

export interface ConversionFunnel {
  views: number;
  ratings: number;
  googleClicks: number;
  viewToRatingPct: number;
  ratingToGooglePct: number;
  overallConversionPct: number;
}

export interface RatingAnomaly {
  detected: boolean;
  baselineAvg: number | null;
  recentAvg: number | null;
  delta: number | null;
  severity: "none" | "watch" | "alert";
  reason: string;
}

export interface FleetLocationRank {
  locationId: string;
  name: string;
  slug: string;
  ratings: number;
  average: number | null;
  wilsonScore: number;
  conversionPct: number;
}

/**
 * Compute Wilson score lower bound (95% confidence) for positive ratings (>= 4 stars)
 * so locations with many 5-star reviews rank reliably above 1-sample flukes.
 */
export function wilsonLowerBound(positive: number, total: number, z = 1.96): number {
  if (total <= 0) return 0;
  const p = positive / total;
  const z2 = z * z;
  const numerator = p + z2 / (2 * total) - z * Math.sqrt((p * (1 - p) + z2 / (4 * total)) / total);
  const denominator = 1 + z2 / total;
  return Number(Math.max(0, numerator / denominator).toFixed(4));
}

export function buildLocationTimeSeries(
  events: ReviewEvent[],
  days = 14,
  now = new Date(),
): DailyBucket[] {
  const buckets = new Map<string, { views: number; ratings: number; clicks: number; sum: number }>();
  const dayMs = 86_400_000;

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * dayMs).toISOString().slice(0, 10);
    buckets.set(d, { views: 0, ratings: 0, clicks: 0, sum: 0 });
  }

  for (const ev of events) {
    const key = ev.ts.slice(0, 10);
    const b = buckets.get(key);
    if (!b) continue;
    if (ev.type === "view") b.views += 1;
    else if (ev.type === "google_click") b.clicks += 1;
    else if (ev.type === "rating") {
      b.ratings += 1;
      b.sum += ev.rating ?? 0;
    }
  }

  return [...buckets.entries()].map(([date, b]) => ({
    date,
    views: b.views,
    ratings: b.ratings,
    googleClicks: b.clicks,
    avgRating: b.ratings > 0 ? Number((b.sum / b.ratings).toFixed(2)) : null,
  }));
}

export function computeConversionFunnel(stats: Pick<LocationStats, "views" | "ratings" | "googleClicks">): ConversionFunnel {
  const viewToRatingPct = stats.views > 0 ? Math.round((stats.ratings / stats.views) * 100) : 0;
  const ratingToGooglePct = stats.ratings > 0 ? Math.round((stats.googleClicks / stats.ratings) * 100) : 0;
  const overallConversionPct = stats.views > 0 ? Math.round((stats.googleClicks / stats.views) * 100) : 0;
  return {
    views: stats.views,
    ratings: stats.ratings,
    googleClicks: stats.googleClicks,
    viewToRatingPct,
    ratingToGooglePct,
    overallConversionPct,
  };
}

/** Compare last 7 days rating average against prior 23 days to spot quality drops early. */
export function detectRatingAnomaly(events: ReviewEvent[], nowMs = Date.now()): RatingAnomaly {
  const dayMs = 86_400_000;
  const recentCutoff = nowMs - 7 * dayMs;
  const baselineCutoff = nowMs - 30 * dayMs;

  const recentRatings: number[] = [];
  const baselineRatings: number[] = [];

  for (const ev of events) {
    if (ev.type !== "rating" || typeof ev.rating !== "number") continue;
    const t = Date.parse(ev.ts);
    if (t >= recentCutoff) recentRatings.push(ev.rating);
    else if (t >= baselineCutoff) baselineRatings.push(ev.rating);
  }

  if (recentRatings.length < 3 || baselineRatings.length < 3) {
    return {
      detected: false,
      baselineAvg: baselineRatings.length ? Number((baselineRatings.reduce((a, b) => a + b, 0) / baselineRatings.length).toFixed(2)) : null,
      recentAvg: recentRatings.length ? Number((recentRatings.reduce((a, b) => a + b, 0) / recentRatings.length).toFixed(2)) : null,
      delta: null,
      severity: "none",
      reason: "Insufficient rating volume for 7-day vs 30-day anomaly comparison.",
    };
  }

  const baselineAvg = Number((baselineRatings.reduce((a, b) => a + b, 0) / baselineRatings.length).toFixed(2));
  const recentAvg = Number((recentRatings.reduce((a, b) => a + b, 0) / recentRatings.length).toFixed(2));
  const delta = Number((recentAvg - baselineAvg).toFixed(2));

  if (delta <= -0.8) {
    return {
      detected: true,
      baselineAvg,
      recentAvg,
      delta,
      severity: "alert",
      reason: `7-day rating dropped by ${Math.abs(delta)} stars vs prior 23-day baseline.`,
    };
  }
  if (delta <= -0.4) {
    return {
      detected: true,
      baselineAvg,
      recentAvg,
      delta,
      severity: "watch",
      reason: `7-day rating dipped by ${Math.abs(delta)} stars vs prior baseline.`,
    };
  }

  return {
    detected: false,
    baselineAvg,
    recentAvg,
    delta,
    severity: "none",
    reason: "Ratings are stable or trending above baseline.",
  };
}

export function rankLocationsFleet(
  items: Array<{ location: Location; stats: LocationStats }>,
): FleetLocationRank[] {
  return items
    .map(({ location, stats }) => {
      const positive = (stats.distribution[4] ?? 0) + (stats.distribution[5] ?? 0);
      const wilsonScore = wilsonLowerBound(positive, stats.ratings);
      const conversionPct = stats.views > 0 ? Math.round((stats.googleClicks / stats.views) * 100) : 0;
      return {
        locationId: location.id,
        name: location.name,
        slug: location.slug,
        ratings: stats.ratings,
        average: stats.average,
        wilsonScore,
        conversionPct,
      };
    })
    .sort((a, b) => b.wilsonScore - a.wilsonScore || b.ratings - a.ratings);
}

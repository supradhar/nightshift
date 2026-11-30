import type { LocationStats } from "@/lib/reviews/types";

/**
 * Industry benchmarks & NPS-equivalent estimator for TapReview local businesses.
 */

export type BusinessCategory =
  | "restaurant"
  | "dental_medical"
  | "auto_repair"
  | "home_services"
  | "salon_spa"
  | "retail";

export interface CategoryBenchmark {
  category: BusinessCategory;
  label: string;
  medianRating: number;
  topQuartileRating: number;
  targetScanToGooglePct: number;
  recommendedMonthlyReviews: number;
}

export const CATEGORY_BENCHMARKS: Record<BusinessCategory, CategoryBenchmark> = {
  restaurant: {
    category: "restaurant",
    label: "Restaurants & Cafes",
    medianRating: 4.3,
    topQuartileRating: 4.7,
    targetScanToGooglePct: 24,
    recommendedMonthlyReviews: 25,
  },
  dental_medical: {
    category: "dental_medical",
    label: "Dental & Medical Clinics",
    medianRating: 4.6,
    topQuartileRating: 4.9,
    targetScanToGooglePct: 30,
    recommendedMonthlyReviews: 12,
  },
  auto_repair: {
    category: "auto_repair",
    label: "Auto Repair & Detailing",
    medianRating: 4.4,
    topQuartileRating: 4.8,
    targetScanToGooglePct: 26,
    recommendedMonthlyReviews: 15,
  },
  home_services: {
    category: "home_services",
    label: "HVAC, Plumbing & Home Services",
    medianRating: 4.5,
    topQuartileRating: 4.8,
    targetScanToGooglePct: 28,
    recommendedMonthlyReviews: 18,
  },
  salon_spa: {
    category: "salon_spa",
    label: "Salons, Barbers & Spas",
    medianRating: 4.6,
    topQuartileRating: 4.9,
    targetScanToGooglePct: 32,
    recommendedMonthlyReviews: 20,
  },
  retail: {
    category: "retail",
    label: "Local Retail & Boutiques",
    medianRating: 4.4,
    topQuartileRating: 4.7,
    targetScanToGooglePct: 20,
    recommendedMonthlyReviews: 15,
  },
};

/** Estimate an NPS-style score (-100..+100) from 1–5 star distribution (5★=Promoter, 4★=Passive, 1-3★=Detractor). */
export function estimateNpsFromDistribution(dist: LocationStats["distribution"]): number | null {
  const total = (dist[1] ?? 0) + (dist[2] ?? 0) + (dist[3] ?? 0) + (dist[4] ?? 0) + (dist[5] ?? 0);
  if (total === 0) return null;
  const promoters = dist[5] ?? 0;
  const detractors = (dist[1] ?? 0) + (dist[2] ?? 0) + (dist[3] ?? 0);
  return Math.round(((promoters - detractors) / total) * 100);
}

export function compareLocationToBenchmark(stats: LocationStats, category: BusinessCategory) {
  const bench = CATEGORY_BENCHMARKS[category];
  const convPct = stats.views > 0 ? Math.round((stats.googleClicks / stats.views) * 100) : 0;
  const ratingDelta = stats.average !== null ? Number((stats.average - bench.medianRating).toFixed(2)) : null;

  return {
    benchmark: bench,
    npsEquivalent: estimateNpsFromDistribution(stats.distribution),
    conversionPct: convPct,
    conversionGapPct: convPct - bench.targetScanToGooglePct,
    ratingDeltaFromMedian: ratingDelta,
    beatsTopQuartile: stats.average !== null && stats.average >= bench.topQuartileRating,
  };
}

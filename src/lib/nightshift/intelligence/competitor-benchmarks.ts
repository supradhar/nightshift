import type { CompanyProduct, ProductFeatureId } from "@/lib/nightshift/product/types";

/**
 * Evaluates feature parity of a provisioned Nightshift product against core SaaS
 * expectations and recommends high-impact modules to ship next.
 */

export interface FeatureRecommendation {
  feature: ProductFeatureId;
  reason: string;
  priority: "high" | "medium";
}

const CORE_EXPECTATIONS: Array<{ feature: ProductFeatureId; reason: string; priority: "high" | "medium" }> = [
  { feature: "search", reason: "Users need instant filtering across entity records.", priority: "high" },
  { feature: "analytics", reason: "Operators expect live KPI summaries inside the app.", priority: "high" },
  { feature: "csv_export", reason: "Portability builds trust with business buyers.", priority: "high" },
  { feature: "csv_import", reason: "Speeds up customer onboarding from spreadsheets.", priority: "medium" },
  { feature: "reminders", reason: "Surfaces items due today without manual checking.", priority: "medium" },
  { feature: "knowledge", reason: "Reduces support load with searchable self-serve docs.", priority: "medium" },
];

export function evaluateProductParity(product: CompanyProduct): {
  parityScore: number;
  enabledCount: number;
  recommendations: FeatureRecommendation[];
} {
  const enabled = new Set(product.features ?? []);
  const recommendations = CORE_EXPECTATIONS.filter((item) => !enabled.has(item.feature));
  const covered = CORE_EXPECTATIONS.length - recommendations.length;
  const parityScore = Math.round((covered / CORE_EXPECTATIONS.length) * 100);

  return {
    parityScore,
    enabledCount: enabled.size,
    recommendations,
  };
}

import type { Company } from "@/lib/nightshift/types";
import { classifyCompanyVertical } from "@/lib/nightshift/playbooks/verticals";

/**
 * Pricing tier architect, annual-discount LTV optimizer, and Good/Better/Best packaging helper.
 */

export interface PackagedTier {
  key: "starter" | "pro" | "scale";
  name: string;
  monthlyUsd: number;
  annualMonthlyUsd: number;
  annualTotalUsd: number;
  targetBuyer: string;
  includedHighlights: string[];
}

export interface PricingArchitecture {
  verticalName: string;
  recommendedAnchorUsd: number;
  annualDiscountPct: number;
  tiers: PackagedTier[];
  rationale: string[];
}

export function buildPricingArchitecture(
  company: Pick<Company, "name" | "idea" | "description" | "targetCustomer">,
  annualDiscountPct = 20,
): PricingArchitecture {
  const { blueprint } = classifyCompanyVertical(company);
  const starterUsd = blueprint.benchmarks.suggestedStarterPriceUsd;
  const proUsd = blueprint.benchmarks.suggestedProPriceUsd;
  const scaleUsd = Math.round((proUsd * 2.5) / 10) * 10 - 1;
  const discount = Math.max(0, Math.min(40, annualDiscountPct));
  const mult = 1 - discount / 100;

  const tiers: PackagedTier[] = [
    {
      key: "starter",
      name: "Starter",
      monthlyUsd: starterUsd,
      annualMonthlyUsd: Math.round(starterUsd * mult),
      annualTotalUsd: Math.round(starterUsd * mult * 12),
      targetBuyer: "Solo operators & early pilot teams",
      includedHighlights: [
        "Core workspace & 1 team seat",
        "CSV import/export & email notifications",
        "Standard support SLA",
      ],
    },
    {
      key: "pro",
      name: "Pro (Recommended)",
      monthlyUsd: proUsd,
      annualMonthlyUsd: Math.round(proUsd * mult),
      annualTotalUsd: Math.round(proUsd * mult * 12),
      targetBuyer: blueprint.idealCustomerProfile,
      includedHighlights: [
        "Up to 10 team seats & custom screens",
        "Outbound webhooks & scoped API keys",
        "Priority onboarding & analytics",
      ],
    },
    {
      key: "scale",
      name: "Scale",
      monthlyUsd: scaleUsd,
      annualMonthlyUsd: Math.round(scaleUsd * mult),
      annualTotalUsd: Math.round(scaleUsd * mult * 12),
      targetBuyer: "Multi-site organizations & high-volume teams",
      includedHighlights: [
        "Unlimited seats & hash-chained audit exports",
        "Dedicated onboarding & SLA guarantees",
        "Custom integrations & compliance packet",
      ],
    },
  ];

  return {
    verticalName: blueprint.name,
    recommendedAnchorUsd: proUsd,
    annualDiscountPct: discount,
    tiers,
    rationale: [
      `Benchmark ${blueprint.name} target LTV:CAC is ${blueprint.benchmarks.targetLtvCacRatio}x with <= ${blueprint.benchmarks.maxMonthlyChurnPct}% monthly churn.`,
      `Offering ${discount}% off annual billing improves upfront cashflow and cuts payback below ${blueprint.benchmarks.maxPaybackMonths} months.`,
      `Position Pro at $${proUsd}/mo as the anchor tier between Starter ($${starterUsd}/mo) and Scale ($${scaleUsd}/mo).`,
    ],
  };
}

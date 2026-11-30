import type { Company, CompanyDocument } from "@/lib/nightshift/types";
import { inferMonthlyPriceCents } from "@/lib/nightshift/product/pricing";
import { classifyCompanyVertical, type VerticalClassification } from "@/lib/nightshift/playbooks/verticals";
import { evaluateCompanySuite, type SuiteEvaluation } from "./evaluator";
import { detectLeakedSecrets } from "./guardrails";

/**
 * Holistic company intelligence analyzer combining vertical blueprint matching,
 * brief completeness, financial sanity checks, and deliverable quality scoring.
 */

export interface BriefGap {
  field: string;
  severity: "high" | "medium" | "low";
  recommendation: string;
}

export interface FinancialHealthSnapshot {
  suggestedPriceUsd: number;
  inferredPriceUsd: number;
  revenueUsd: number;
  expensesUsd: number;
  netUsd: number;
  breakEvenCustomers: number;
  leadPipelineCount: number;
  contactedLeadRatio: number;
}

export interface CompanyIntelligenceReport {
  generatedAt: string;
  vertical: VerticalClassification;
  readinessScore: number;
  briefGaps: BriefGap[];
  financial: FinancialHealthSnapshot;
  suite: SuiteEvaluation;
  secretWarnings: number;
}

export function analyzeBriefGaps(company: Company): BriefGap[] {
  const gaps: BriefGap[] = [];
  if (company.idea.trim().length < 40) {
    gaps.push({
      field: "idea",
      severity: "high",
      recommendation: "Expand the core idea to at least 40 characters specifying the problem and concrete offer.",
    });
  }
  if (!company.targetCustomer.trim()) {
    gaps.push({
      field: "targetCustomer",
      severity: "high",
      recommendation: "Define a specific target customer profile so outreach and ads avoid generic messaging.",
    });
  }
  if (!company.description.trim()) {
    gaps.push({
      field: "description",
      severity: "medium",
      recommendation: "Add product context, differentiators, or constraints in Description.",
    });
  }
  if ((company.leads ?? []).length === 0) {
    gaps.push({
      field: "leads",
      severity: "medium",
      recommendation: "Paste initial prospect leads in Workspace or share /c/" + company.slug + " to seed waitlist signups.",
    });
  }
  if ((company.briefFiles ?? []).length === 0) {
    gaps.push({
      field: "briefFiles",
      severity: "low",
      recommendation: "Upload a pitch deck, pricing sheet, or customer call notes to ground all 9 agents.",
    });
  }
  return gaps;
}

export function buildCompanyIntelligenceReport(
  company: Company,
  docs: CompanyDocument[],
): CompanyIntelligenceReport {
  const vertical = classifyCompanyVertical(company);
  const briefGaps = analyzeBriefGaps(company);
  const suite = evaluateCompanySuite(company, docs);

  const inferredPriceUsd = Math.round((inferMonthlyPriceCents(company.idea, company.description) ?? 2900) / 100);
  const suggestedPriceUsd = vertical.blueprint.benchmarks.suggestedStarterPriceUsd;

  const revenueUsd = (company.ledger ?? [])
    .filter((e) => e.kind === "revenue")
    .reduce((s, e) => s + e.amount, 0);
  const expensesUsd = (company.ledger ?? [])
    .filter((e) => e.kind === "expense")
    .reduce((s, e) => s + e.amount, 0);
  const netUsd = Number((revenueUsd - expensesUsd).toFixed(2));

  const effectivePrice = Math.max(1, inferredPriceUsd || suggestedPriceUsd);
  const breakEvenCustomers = expensesUsd > 0 ? Math.ceil(expensesUsd / effectivePrice) : 1;
  const leads = company.leads ?? [];
  const contacted = leads.filter((l) => Boolean(l.contactedAt)).length;
  const contactedLeadRatio = leads.length ? Number((contacted / leads.length).toFixed(2)) : 0;

  let secretWarnings = 0;
  for (const d of docs) {
    secretWarnings += detectLeakedSecrets(d.content).length;
  }

  const gapPenalty = briefGaps.reduce(
    (sum, g) => sum + (g.severity === "high" ? 12 : g.severity === "medium" ? 6 : 2),
    0,
  );
  const readinessScore = Math.max(0, Math.min(100, Math.round(suite.overallScore * 0.7 + (100 - gapPenalty) * 0.3)));

  return {
    generatedAt: new Date().toISOString(),
    vertical,
    readinessScore,
    briefGaps,
    financial: {
      suggestedPriceUsd,
      inferredPriceUsd,
      revenueUsd,
      expensesUsd,
      netUsd,
      breakEvenCustomers,
      leadPipelineCount: leads.length,
      contactedLeadRatio,
    },
    suite,
    secretWarnings,
  };
}

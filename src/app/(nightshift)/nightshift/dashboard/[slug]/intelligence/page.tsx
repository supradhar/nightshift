import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { nightshift } from "@/lib/nightshift/store";
import { creditState } from "@/lib/nightshift/runner";
import { buildCompanyIntelligenceReport } from "@/lib/nightshift/intelligence/brief-analyzer";
import { forecastCreditRunway, telemetryStore } from "@/lib/nightshift/intelligence/telemetry";
import { IntelligencePanel } from "@/components/nightshift/intelligence-panel";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function CompanyIntelligencePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { user, company } = await loadOwnedCompany(slug);
  const [docs, credits, allCompanies, modelStats] = await Promise.all([
    nightshift.listDocuments(company.id),
    creditState(user.id),
    nightshift.listCompanies(user.id),
    telemetryStore.modelSummary(company.id),
  ]);

  const report = buildCompanyIntelligenceReport(company, docs);
  const forecast = forecastCreditRunway({
    tierKey: credits.tier.key,
    creditsUsed: credits.used,
    companies: allCompanies,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{company.name} intelligence</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Vertical benchmarks, deliverable quality rubrics, guardrail checks, and credit runway forecasting.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href={`/nightshift/dashboard/${company.slug}`} />}>
          <ArrowLeftIcon data-icon="inline-start" />
          Overview
        </Button>
      </div>

      <IntelligencePanel report={report} forecast={forecast} modelStats={modelStats} />
    </div>
  );
}

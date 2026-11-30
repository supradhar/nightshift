import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { inferMonthlyPriceCents } from "@/lib/nightshift/product/pricing";
import { buildMonthlyPnl } from "@/lib/nightshift/finance/reconciliation";
import { buildSensitivityMatrix, projectUnitEconomics } from "@/lib/nightshift/finance/unit-economics";
import { FinanceStudio } from "@/components/nightshift/finance-studio";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function CompanyFinancePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company } = await loadOwnedCompany(slug);
  const arpaUsd = Math.max(10, Math.round((inferMonthlyPriceCents(company.idea, company.description) ?? 2900) / 100));
  const baseInput = {
    startingCustomers: 5,
    monthlyNewCustomers: 8,
    monthlyGrowthRatePct: 12,
    arpaUsd,
    monthlyChurnPct: 3.5,
    grossMarginPct: 82,
    cacUsd: 65,
    fixedMonthlyOpExUsd: 450,
    startingCashUsd: 5000,
    months: 12,
  };
  const initialProjection = projectUnitEconomics(baseInput);
  const initialSensitivity = buildSensitivityMatrix(baseInput);
  const initialPnl = buildMonthlyPnl(company.ledger ?? []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{company.name} financial model</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Cohort MRR forecasts, CAC payback, price sensitivity, and historical ledger P&L.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href={`/nightshift/dashboard/${company.slug}`} />}>
          <ArrowLeftIcon data-icon="inline-start" /> Overview
        </Button>
      </div>

      <FinanceStudio
        slug={slug}
        initialProjection={initialProjection}
        initialSensitivity={initialSensitivity}
        initialPnl={initialPnl}
      />
    </div>
  );
}

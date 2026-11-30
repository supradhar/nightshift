import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { buildWeeklyExecutionPlan } from "@/lib/nightshift/intelligence/weekly-planner";
import { WeeklyPlannerPanel } from "@/components/nightshift/weekly-planner-panel";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function CompanyPlannerPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company } = await loadOwnedCompany(slug);
  const product = await ensureProvisioned(company);
  const plan = buildWeeklyExecutionPlan(company, product);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{company.name} weekly execution plan</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Monday–Friday operator & agent schedule calibrated to your pipeline and product backlog.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href={`/nightshift/dashboard/${company.slug}`} />}>
          <ArrowLeftIcon data-icon="inline-start" /> Overview
        </Button>
      </div>

      <WeeklyPlannerPanel plan={plan} />
    </div>
  );
}

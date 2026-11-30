import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { buildPricingArchitecture } from "@/lib/nightshift/intelligence/pricing-advisor";
import { PricingAdvisorPanel } from "@/components/nightshift/pricing-advisor-panel";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function CompanyPricingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company } = await loadOwnedCompany(slug);
  const architecture = buildPricingArchitecture(company, 20);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{company.name} pricing architect</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Good/Better/Best packaging and annual discount benchmarks calibrated to your industry vertical.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href={`/nightshift/dashboard/${company.slug}`} />}>
          <ArrowLeftIcon data-icon="inline-start" /> Overview
        </Button>
      </div>

      <PricingAdvisorPanel architecture={architecture} />
    </div>
  );
}

import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { auditLandingHtml } from "@/lib/nightshift/growth/seo-audit";
import { growthExperiments } from "@/lib/nightshift/growth/experiments";
import { GrowthConsole } from "@/components/nightshift/growth-console";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function CompanyGrowthPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company } = await loadOwnedCompany(slug);
  const experiments = await growthExperiments.list(slug);
  const seoAudit = company.websiteHtml ? auditLandingHtml(company.websiteHtml) : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{company.name} growth & SEO</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Landing page conversion audit and ICE-scored growth experiment queue.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href={`/nightshift/dashboard/${company.slug}`} />}>
          <ArrowLeftIcon data-icon="inline-start" /> Overview
        </Button>
      </div>

      <GrowthConsole slug={slug} seoAudit={seoAudit} initialExperiments={experiments} />
    </div>
  );
}

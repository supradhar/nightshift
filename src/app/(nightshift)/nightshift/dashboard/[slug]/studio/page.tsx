import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { buildVerticalProductBlueprint } from "@/lib/nightshift/product/blueprints";
import { generateProductBundleFiles } from "@/lib/nightshift/product/exporter";
import { ExportStudio } from "@/components/nightshift/export-studio";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function CompanyStudioPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company } = await loadOwnedCompany(slug);
  const product = await ensureProvisioned(company);
  const files = generateProductBundleFiles(company, product);
  const blueprint = buildVerticalProductBlueprint(company);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{company.name} export studio</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Inspect deployable schema SQL, seed data, Docker, and Render configs generated from your spec.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href={`/nightshift/dashboard/${company.slug}/stack`} />}>
          <ArrowLeftIcon data-icon="inline-start" /> Stack
        </Button>
      </div>

      <ExportStudio slug={slug} files={files} blueprint={blueprint} />
    </div>
  );
}

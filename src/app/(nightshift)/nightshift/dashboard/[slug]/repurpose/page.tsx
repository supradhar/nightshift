import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { nightshift } from "@/lib/nightshift/store";
import { repurposeCompanyAssets } from "@/lib/nightshift/intelligence/content-repurposer";
import { RepurposeConsole } from "@/components/nightshift/repurpose-console";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function CompanyRepurposePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company } = await loadOwnedCompany(slug);
  const docs = await nightshift.listDocuments(company.id);
  const assets = repurposeCompanyAssets(company, docs);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{company.name} content repurposer</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Turn mission and research documents into social threads, LinkedIn posts, and launch copy.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href={`/nightshift/dashboard/${company.slug}`} />}>
          <ArrowLeftIcon data-icon="inline-start" /> Overview
        </Button>
      </div>

      <RepurposeConsole assets={assets} />
    </div>
  );
}

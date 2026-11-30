import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { buildExecutiveDigest } from "@/lib/nightshift/comms/digest";
import { KnowledgeSearchPanel } from "@/components/nightshift/knowledge-search-panel";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function CompanyKnowledgePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { company } = await loadOwnedCompany(slug);
  const [docs, tasks, product] = await Promise.all([
    nightshift.listDocuments(company.id),
    nightshift.listTasks(company.id, 100),
    ensureProvisioned(company),
  ]);

  const indexedCount =
    docs.length + (company.briefFiles?.length ?? 0) + (product.knowledge?.length ?? 0);
  const digest = buildExecutiveDigest({
    company,
    product,
    docs,
    tasks,
    period: "morning",
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{company.name} knowledge & brief</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Search across every agent report, uploaded document, and executive briefing.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href={`/nightshift/dashboard/${company.slug}`} />}>
          <ArrowLeftIcon data-icon="inline-start" /> Overview
        </Button>
      </div>

      <KnowledgeSearchPanel slug={slug} indexedCount={indexedCount} digest={digest} />
    </div>
  );
}

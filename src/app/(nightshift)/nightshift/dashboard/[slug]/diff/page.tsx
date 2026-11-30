import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { nightshift } from "@/lib/nightshift/store";
import { computeLineDiff } from "@/lib/platform/diff";
import { DOCUMENT_LABELS, type DocumentKind } from "@/lib/nightshift/types";
import { DocDiffViewer } from "@/components/nightshift/doc-diff-viewer";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function CompanyDocDiffPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ kind?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const { company } = await loadOwnedCompany(slug);
  const docs = await nightshift.listDocuments(company.id);

  const kind = (sp.kind || docs[0]?.kind || "mission") as DocumentKind;
  const versions = docs.filter((d) => d.kind === kind);
  const latest = versions[0];
  const previous = versions[1];
  const diff = latest && previous ? computeLineDiff(previous.content, latest.content) : null;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{company.name} document diff</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Compare the latest two versions of {DOCUMENT_LABELS[kind] ?? kind}.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href={`/nightshift/dashboard/${company.slug}/documents`} />}>
          <ArrowLeftIcon data-icon="inline-start" /> Documents
        </Button>
      </div>

      {diff && latest && previous ? (
        <DocDiffViewer
          diff={diff}
          titleA={`${previous.createdAt.slice(0, 10)} (prev)`}
          titleB={`${latest.createdAt.slice(0, 10)} (latest)`}
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          At least two revisions of {DOCUMENT_LABELS[kind] ?? kind} are needed to display a diff.
        </p>
      )}
    </div>
  );
}

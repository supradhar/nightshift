import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { nightshift } from "@/lib/nightshift/store";
import { AGENT_BY_KEY } from "@/lib/nightshift/agents";
import { DOCUMENT_LABELS } from "@/lib/nightshift/types";
import { formatDate } from "@/lib/format";
import { AgentIcon } from "@/components/nightshift/agent-icon";
import { Markdown } from "@/components/nightshift/markdown";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function DocumentPage({ params }: { params: Promise<{ slug: string; docId: string }> }) {
  const { slug, docId } = await params;
  const { company } = await loadOwnedCompany(slug);
  const doc = await nightshift.getDocument(docId);
  if (!doc || doc.companyId !== company.id) notFound();
  const base = `/nightshift/dashboard/${company.slug}`;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" render={<Link href={`${base}/documents`} />}>
          <ArrowLeftIcon data-icon="inline-start" />
          Documents
        </Button>
        <CopyButton text={doc.content} label="Copy as Markdown" />
      </div>
      <article className="rounded-2xl border border-border bg-card p-6 md:p-8">
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <AgentIcon agent={doc.agent} className="size-8" />
          <span>
            {DOCUMENT_LABELS[doc.kind]} · {AGENT_BY_KEY[doc.agent].name} · {formatDate(doc.createdAt)}
          </span>
        </div>
        <div className="mt-6">
          <Markdown content={doc.content} />
        </div>
      </article>
    </div>
  );
}

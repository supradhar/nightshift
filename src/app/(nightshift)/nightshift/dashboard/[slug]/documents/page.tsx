import Link from "next/link";
import { FileTextIcon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { nightshift } from "@/lib/nightshift/store";
import { AGENT_BY_KEY } from "@/lib/nightshift/agents";
import { DOCUMENT_LABELS } from "@/lib/nightshift/types";
import { formatDate } from "@/lib/format";
import { AgentIcon } from "@/components/nightshift/agent-icon";

export const dynamic = "force-dynamic";

export default async function DocumentsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company } = await loadOwnedCompany(slug);
  const docs = await nightshift.listDocuments(company.id);
  const base = `/nightshift/dashboard/${company.slug}/documents`;

  const groups = new Map<string, typeof docs>();
  for (const d of docs) groups.set(d.kind, [...(groups.get(d.kind) ?? []), d]);

  return (
    <div className="grid gap-6">
      <div>
        <h2 className="text-lg font-semibold">Documents</h2>
        <p className="text-sm text-muted-foreground">Every agent run leaves a document. Newest first, grouped by type; older versions stay available.</p>
      </div>
      {!docs.length && (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          <FileTextIcon className="mx-auto size-6" />
          <p className="mt-2">No documents yet. The first cycle starts as soon as you create the company.</p>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {[...groups.entries()].map(([kind, list]) => (
          <section key={kind} className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-3">
              <AgentIcon agent={list[0].agent} className="size-8" />
              <div>
                <h3 className="font-semibold">{DOCUMENT_LABELS[list[0].kind]}</h3>
                <p className="text-xs text-muted-foreground">
                  {AGENT_BY_KEY[list[0].agent].name} · {list.length} version{list.length === 1 ? "" : "s"}
                </p>
              </div>
            </div>
            <ul className="mt-3 divide-y divide-border text-sm">
              {list.slice(0, 5).map((d, i) => (
                <li key={d.id}>
                  <Link href={`${base}/${d.id}`} className="flex items-center justify-between gap-3 py-2 hover:underline">
                    <span className="truncate">{d.title}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">{i === 0 ? "Latest · " : ""}{formatDate(d.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

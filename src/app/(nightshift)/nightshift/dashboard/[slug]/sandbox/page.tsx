import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { nightshift } from "@/lib/nightshift/store";
import { previewAgentRun } from "@/lib/nightshift/intelligence/sandbox-runner";
import { simulatePersonaReactions } from "@/lib/nightshift/intelligence/persona-simulator";
import { SandboxConsole } from "@/components/nightshift/sandbox-console";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function CompanySandboxPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company } = await loadOwnedCompany(slug);
  const [docs, tasks] = await Promise.all([
    nightshift.listDocuments(company.id),
    nightshift.listTasks(company.id, 12),
  ]);
  const recent = tasks.map((t) => `${t.agent} — ${t.summary}`);
  const initialPreview = previewAgentRun("ceo", company, docs, recent, 5500);
  const initialPersonas = simulatePersonaReactions(initialPreview.draftPreview);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{company.name} agent sandbox</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Dry-run agent prompts, context budgets, and buyer persona reactions at zero credit cost.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href={`/nightshift/dashboard/${company.slug}`} />}>
          <ArrowLeftIcon data-icon="inline-start" /> Overview
        </Button>
      </div>

      <SandboxConsole slug={slug} initialPreview={initialPreview} initialPersonas={initialPersonas} />
    </div>
  );
}

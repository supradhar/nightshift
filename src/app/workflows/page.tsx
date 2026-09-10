import Link from "next/link";
import type { Metadata } from "next";
import { PlusIcon } from "lucide-react";
import { store } from "@/lib/engine/store";
import { describeTrigger, relativeTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EnabledSwitch, RunNowButton } from "@/components/workflow-actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Workflows" };

export default async function WorkflowsPage() {
  const workflows = await store.listWorkflows();

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Workflows</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {workflows.length === 0
              ? "Nothing here yet."
              : `${workflows.length} workflow${workflows.length === 1 ? "" : "s"}`}
          </p>
        </div>
        <Button render={<Link href="/workflows/new" />}>
          <PlusIcon data-icon="inline-start" />
          New workflow
        </Button>
      </div>

      {workflows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center">
          <h2 className="font-medium">No workflows yet</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
            Start from a template with a price attached, or build one from scratch.
          </p>
          <Button className="mt-4" render={<Link href="/workflows/new" />}>
            Browse templates
          </Button>
        </div>
      ) : (
        <div className="grid gap-3">
          {workflows.map((wf) => (
            <div
              key={wf.id}
              className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <Link href={`/workflows/${wf.id}`} className="font-medium hover:underline">
                  {wf.name}
                </Link>
                {wf.description && (
                  <p className="mt-0.5 line-clamp-1 text-sm text-muted-foreground">{wf.description}</p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <Badge variant="outline">{describeTrigger(wf.trigger)}</Badge>
                  <span>{wf.steps.length} steps</span>
                  <span>·</span>
                  <span>{wf.runCount} runs</span>
                  <span>·</span>
                  <span>last run {relativeTime(wf.lastRunAt)}</span>
                </div>
              </div>
              <div className="flex items-center gap-3 sm:shrink-0">
                <EnabledSwitch workflow={wf} />
                <RunNowButton workflow={wf} variant="outline" />
                <Button variant="ghost" size="sm" render={<Link href={`/workflows/${wf.id}`} />}>
                  Edit
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

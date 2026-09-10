import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeftIcon } from "lucide-react";
import { store } from "@/lib/engine/store";
import { getBaseUrl } from "@/lib/base-url";
import { describeTrigger, relativeTime } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { WorkflowEditor } from "@/components/workflow-editor";
import { DeleteWorkflowButton, EnabledSwitch } from "@/components/workflow-actions";
import { RunList } from "@/components/run-list";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const wf = await store.getWorkflow(id);
  return { title: wf?.name ?? "Workflow" };
}

export default async function WorkflowPage({ params }: Props) {
  const { id } = await params;
  const wf = await store.getWorkflow(id);
  if (!wf) notFound();
  const [runs, baseUrl] = await Promise.all([store.listRuns({ workflowId: id, limit: 25 }), getBaseUrl()]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Button variant="ghost" size="sm" className="-ml-2" render={<Link href="/workflows" />}>
            <ArrowLeftIcon data-icon="inline-start" />
            Workflows
          </Button>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">{wf.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="outline">{describeTrigger(wf.trigger)}</Badge>
            <span>{wf.runCount} runs</span>
            <span>·</span>
            <span>last run {relativeTime(wf.lastRunAt)}</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <EnabledSwitch workflow={wf} />
          <DeleteWorkflowButton workflow={wf} />
        </div>
      </div>

      <WorkflowEditor workflow={wf} webhookBase={baseUrl} />

      <Card>
        <CardHeader>
          <CardTitle>Run history</CardTitle>
          <CardDescription>Most recent 25 runs for this workflow.</CardDescription>
        </CardHeader>
        <CardContent>
          <RunList
            runs={runs}
            showWorkflow={false}
            emptyMessage="No runs yet. Use the test run panel, or send data to the webhook URL."
          />
        </CardContent>
      </Card>
    </div>
  );
}

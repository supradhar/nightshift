import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { store } from "@/lib/engine/store";
import { WorkflowSimulator } from "@/components/workflow-simulator";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function WorkflowSimulatorPage() {
  const workflows = await store.listWorkflows();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Workflow simulator</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Dry-run FlowForge workflows and inspect DAG dependency waves safely.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href="/workflows" />}>
          <ArrowLeftIcon data-icon="inline-start" /> Workflows
        </Button>
      </div>

      <WorkflowSimulator workflows={workflows} />
    </div>
  );
}

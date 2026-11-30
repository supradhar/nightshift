import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { listAutomationBlueprints } from "@/lib/engine/advanced/templates-library";
import { BlueprintsGallery } from "@/components/blueprints-gallery";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default function WorkflowBlueprintsPage() {
  const blueprints = listAutomationBlueprints().map((bp) => ({
    id: bp.id,
    name: bp.name,
    category: bp.category,
    description: bp.description,
    params: bp.params,
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Automation blueprints</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Instantiate production-ready FlowForge workflows for alerts, digests, and webhooks.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href="/workflows" />}>
          <ArrowLeftIcon data-icon="inline-start" /> Workflows
        </Button>
      </div>

      <BlueprintsGallery blueprints={blueprints} />
    </div>
  );
}

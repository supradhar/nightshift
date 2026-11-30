import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { creditState } from "@/lib/nightshift/runner";
import { planAgentCycle } from "@/lib/nightshift/orchestration/cycle-planner";
import { memoryGraph } from "@/lib/nightshift/orchestration/memory-graph";
import { MemoryConsole } from "@/components/nightshift/memory-console";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function CompanyMemoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { user, company } = await loadOwnedCompany(slug);
  const [nodes, credits] = await Promise.all([
    memoryGraph.listActive(slug),
    creditState(user.id),
  ]);
  const cyclePlan = planAgentCycle({
    tier: credits.tier.key,
    creditsRemaining: credits.remaining,
    unlimited: credits.unlimited,
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{company.name} memory & cycle planner</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Episodic memory across agent runs and dependency-staged cycle planning.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href={`/nightshift/dashboard/${company.slug}`} />}>
          <ArrowLeftIcon data-icon="inline-start" /> Overview
        </Button>
      </div>

      <MemoryConsole slug={slug} initialNodes={nodes} cyclePlan={cyclePlan} />
    </div>
  );
}

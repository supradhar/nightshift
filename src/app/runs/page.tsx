import type { Metadata } from "next";
import { store } from "@/lib/engine/store";
import { RunList } from "@/components/run-list";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Runs" };

export default async function RunsPage() {
  const [runs, stats] = await Promise.all([store.listRuns({ limit: 200 }), store.stats()]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Runs</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {stats.runs === 0
            ? "Every workflow execution will show up here with its full log."
            : `${stats.runs} runs · ${stats.success} succeeded · ${stats.failed} failed · ${stats.last24h} in the last 24h`}
        </p>
      </div>
      <RunList runs={runs} emptyMessage="No runs yet. Open a workflow and press Run now." />
    </div>
  );
}

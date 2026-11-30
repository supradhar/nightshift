import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { dlqStore } from "@/lib/engine/advanced/replay";
import { observabilitySnapshot, recentLogs } from "@/lib/platform/observability";
import { RATE_POLICIES } from "@/lib/platform/rate-limit";
import { DiagnosticsConsole } from "@/components/admin/diagnostics-console";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function AdminDiagnosticsPage() {
  const [dlq] = await Promise.all([dlqStore.list()]);
  const snapshot = observabilitySnapshot();
  const logs = recentLogs({ limit: 80 });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">System diagnostics</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Observability telemetry, cron inspector, rate-limit policies, and dead-letter queue.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" render={<a href="/api/metrics" target="_blank" rel="noreferrer" />}>
            Prometheus /api/metrics
          </Button>
          <Button variant="outline" size="sm" render={<Link href="/admin" />}>
            <ArrowLeftIcon data-icon="inline-start" /> Back to admin
          </Button>
        </div>
      </div>

      <DiagnosticsConsole
        snapshot={snapshot}
        initialLogs={logs}
        initialDlq={dlq}
        ratePolicies={Object.values(RATE_POLICIES)}
      />
    </div>
  );
}

"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { DeadLetterEntry } from "@/lib/engine/advanced/replay";
import type { LogRecord } from "@/lib/platform/observability";
import type { RateLimitPolicy } from "@/lib/platform/rate-limit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface Snapshot {
  bootAt: string;
  uptimeSec: number;
  memoryMb: { rss: number; heapUsed: number; heapTotal: number };
  bufferedLogs: number;
  metricSeries: number;
}

export function DiagnosticsConsole({
  snapshot,
  initialLogs,
  initialDlq,
  ratePolicies,
}: {
  snapshot: Snapshot;
  initialLogs: LogRecord[];
  initialDlq: DeadLetterEntry[];
  ratePolicies: RateLimitPolicy[];
}) {
  const [dlq, setDlq] = useState(initialDlq);
  const [cronInput, setCronInput] = useState("0 9 * * 1-5");
  const [cronResult, setCronResult] = useState<{ explanation: string; nextRunsUtc: string[] } | null>(null);

  async function inspectCron(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/admin/diagnostics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "inspect_cron", cron: cronInput }),
      });
      const data = (await res.json()) as { explanation?: string; nextRunsUtc?: string[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Invalid cron");
      setCronResult({
        explanation: data.explanation ?? "",
        nextRunsUtc: data.nextRunsUtc ?? [],
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    }
  }

  async function discardDlq(dlqId: string) {
    const res = await fetch("/api/admin/diagnostics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "dlq_discard", dlqId }),
    });
    if (res.ok) {
      setDlq((prev) => prev.map((d) => (d.id === dlqId ? { ...d, status: "discarded" } : d)));
      toast.success("DLQ item discarded");
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric title="Uptime" value={`${snapshot.uptimeSec}s`} sub={`Booted ${snapshot.bootAt.slice(0, 19)}Z`} />
        <Metric title="Heap used" value={`${snapshot.memoryMb.heapUsed} MB`} sub={`RSS ${snapshot.memoryMb.rss} MB`} />
        <Metric title="Buffered logs" value={String(snapshot.bufferedLogs)} sub="Structured ring buffer" />
        <Metric title="Metric series" value={String(snapshot.metricSeries)} sub="Exported via /api/metrics" />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Cron expression inspector</CardTitle>
          <CardDescription>Validate 5-field cron expressions and preview upcoming UTC triggers.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={inspectCron} className="flex gap-2">
            <Input value={cronInput} onChange={(e) => setCronInput(e.target.value)} className="font-mono" />
            <Button type="submit">Preview runs</Button>
          </form>
          {cronResult && (
            <div className="rounded-xl border border-border p-3 text-xs">
              <p className="font-medium">{cronResult.explanation}</p>
              <ul className="mt-2 space-y-1 font-mono text-muted-foreground">
                {cronResult.nextRunsUtc.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Rate limit policies</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-5">
          {ratePolicies.map((p) => (
            <div key={p.id} className="rounded-xl border border-border p-3 text-xs">
              <p className="font-mono font-medium">{p.id}</p>
              <p className="mt-1 text-muted-foreground">
                {p.limit} req / {Math.round(p.windowMs / 1000)}s
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Dead-letter queue ({dlq.length})</CardTitle>
          <CardDescription>Failed workflow runs queued for inspection or replay.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {dlq.length === 0 ? (
            <p className="text-sm text-muted-foreground">Dead-letter queue is empty.</p>
          ) : (
            dlq.map((item) => (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3 text-xs">
                <div>
                  <p className="font-medium">{item.workflowName}</p>
                  <p className="text-muted-foreground">
                    {item.error} · attempts={item.attempts}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{item.status}</Badge>
                  {item.status === "pending" && (
                    <Button variant="outline" size="sm" onClick={() => discardDlq(item.id)}>
                      Discard
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent structured logs ({initialLogs.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {initialLogs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No structured logs buffered yet.</p>
          ) : (
            initialLogs.slice(0, 25).map((entry) => (
              <div key={entry.id} className="rounded-lg border border-border/60 p-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-medium">
                    [{entry.level.toUpperCase()}] {entry.component}
                  </span>
                  <span className="text-muted-foreground">{entry.ts}</span>
                </div>
                <p className="mt-1">{entry.message}</p>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Metric({ title, value, sub }: { title: string; value: string; sub: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}

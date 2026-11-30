"use client";

import { useState } from "react";
import { toast } from "sonner";
import { PlayIcon } from "lucide-react";
import type { Workflow } from "@/lib/engine/types";
import type { WorkflowDagAnalysis } from "@/lib/engine/advanced/dag";
import type { SimulationReport } from "@/lib/engine/advanced/replay";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

interface SimulateResponse {
  dag: WorkflowDagAnalysis;
  simulation: SimulationReport;
  schedule: { cron: string; explanation: string; nextRunsUtc: string[] } | null;
  error?: string;
}

export function WorkflowSimulator({ workflows }: { workflows: Workflow[] }) {
  const [selectedId, setSelectedId] = useState(workflows[0]?.id ?? "");
  const [payloadText, setPayloadText] = useState('{"email": "demo@example.com", "rating": 2, "amount": 150}');
  const [result, setResult] = useState<SimulateResponse | null>(null);
  const [busy, setBusy] = useState(false);

  async function runSimulation() {
    if (!selectedId) return;
    setBusy(true);
    try {
      const payload = JSON.parse(payloadText) as Record<string, unknown>;
      const res = await fetch(`/api/workflows/${selectedId}/simulate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ payload }),
      });
      const data = (await res.json()) as SimulateResponse;
      if (!res.ok) throw new Error(data.error ?? "Simulation failed");
      setResult(data);
      toast.success("Dry-run simulation completed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to simulate");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Dry-run workflow simulator & DAG analyzer</CardTitle>
          <CardDescription>
            Validate variable dependencies, parallel execution waves, and step outputs without hitting live APIs.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {workflows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Create a workflow first to simulate it here.</p>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="sim-wf" className="mb-1.5 block text-sm font-medium">
                    Workflow
                  </label>
                  <select
                    id="sim-wf"
                    value={selectedId}
                    onChange={(e) => setSelectedId(e.target.value)}
                    className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {workflows.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.steps.length} steps)
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end">
                  <Button onClick={runSimulation} disabled={busy}>
                    <PlayIcon data-icon="inline-start" /> Run dry simulation
                  </Button>
                </div>
              </div>
              <div>
                <label htmlFor="sim-payload" className="mb-1.5 block text-sm font-medium">
                  Mock trigger payload (JSON)
                </label>
                <Textarea
                  id="sim-payload"
                  rows={4}
                  value={payloadText}
                  onChange={(e) => setPayloadText(e.target.value)}
                  className="font-mono text-xs"
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {result && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>DAG analysis & schedule</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex flex-wrap gap-2">
                <Badge variant={result.dag.valid ? "default" : "destructive"}>
                  {result.dag.valid ? "Valid DAG" : "Dependency errors"}
                </Badge>
                <Badge variant="secondary">{result.dag.waves.length} execution wave(s)</Badge>
                <Badge variant="outline">Max parallelism: {result.dag.estimatedMaxParallelism}</Badge>
              </div>
              {result.dag.diagnostics.map((d, idx) => (
                <div key={idx} className="rounded-lg border border-border p-2.5 text-xs">
                  <Badge variant={d.severity === "error" ? "destructive" : "secondary"} className="mr-2">
                    Step {d.stepIndex + 1}
                  </Badge>
                  {d.message}
                </div>
              ))}
              {result.schedule && (
                <div className="rounded-xl border border-border p-3 text-xs">
                  <p className="font-medium">
                    {result.schedule.cron} — {result.schedule.explanation}
                  </p>
                  <p className="mt-1 font-mono text-muted-foreground">
                    Next UTC: {result.schedule.nextRunsUtc.join(" | ")}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>
                Simulation trace ({result.simulation.finalStatus}, ~{result.simulation.estimatedDurationMs}ms)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {result.simulation.steps.map((s) => (
                <div key={s.index} className="rounded-xl border border-border p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">
                      #{s.index + 1} {s.name} ({s.type})
                    </span>
                    <Badge variant={s.outcome === "executed" ? "default" : "outline"}>{s.outcome}</Badge>
                  </div>
                  <p className="mt-1 text-muted-foreground">{s.summary}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

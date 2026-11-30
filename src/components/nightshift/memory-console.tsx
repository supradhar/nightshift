"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { MemoryKind, MemoryNode } from "@/lib/nightshift/orchestration/memory-graph";
import type { CyclePlan } from "@/lib/nightshift/orchestration/cycle-planner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function MemoryConsole({
  slug,
  initialNodes,
  cyclePlan,
}: {
  slug: string;
  initialNodes: MemoryNode[];
  cyclePlan: CyclePlan;
}) {
  const [nodes, setNodes] = useState(initialNodes);
  const [kind, setKind] = useState<MemoryKind>("fact");
  const [statement, setStatement] = useState("");
  const [tags, setTags] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);

  async function saveMemory(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/nightshift/${slug}/memory`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          agent: "ceo",
          statement,
          tags: tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
        }),
      });
      const data = (await res.json()) as { node?: MemoryNode; error?: string };
      if (!res.ok || !data.node) throw new Error(data.error ?? "Save failed");
      setNodes((prev) => [data.node!, ...prev]);
      setStatement("");
      setTags("");
      toast.success("Memory recorded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function recallMemories(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch(`/api/nightshift/${slug}/memory?q=${encodeURIComponent(query)}`);
    if (res.ok) {
      const data = (await res.json()) as { nodes: MemoryNode[] };
      setNodes(data.nodes);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Next cycle execution stages ({cyclePlan.estimatedCredits} credits)</CardTitle>
          <CardDescription>
            Tier: {cyclePlan.tier} · {cyclePlan.affordable ? "Sufficient credits" : "Insufficient credits"}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-4">
          {cyclePlan.stages.map((st) => (
            <div key={st.stageIndex} className="rounded-xl border border-border p-3 text-xs">
              <p className="font-medium">
                Stage {st.stageIndex + 1}: {st.name}
              </p>
              <div className="mt-2 flex flex-wrap gap-1">
                {st.agents.map((ag) => (
                  <Badge key={ag} variant="secondary">
                    {ag}
                  </Badge>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Record company memory</CardTitle>
          <CardDescription>Persist founder decisions, customer objections, or key metrics across cycles.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveMemory} className="grid gap-3 sm:grid-cols-4">
            <div>
              <Label htmlFor="mem-kind">Kind</Label>
              <select
                id="mem-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as MemoryKind)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="fact">Fact</option>
                <option value="decision">Decision</option>
                <option value="objection">Objection</option>
                <option value="citation">Citation</option>
                <option value="metric">Metric</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="mem-stmt">Statement</Label>
              <Input
                id="mem-stmt"
                value={statement}
                onChange={(e) => setStatement(e.target.value)}
                placeholder="Annual contracts convert 2x faster with 14-day pilot"
                required
              />
            </div>
            <div>
              <Label htmlFor="mem-tags">Tags (comma-separated)</Label>
              <Input id="mem-tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="pricing, sales" />
            </div>
            <div className="sm:col-span-4">
              <Button type="submit" disabled={busy}>
                Save memory
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Active memory graph ({nodes.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={recallMemories} className="flex gap-2">
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Recall memories matching query..." />
            <Button type="submit" variant="outline">
              Recall
            </Button>
          </form>

          {nodes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No active memories recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {nodes.map((n) => (
                <div key={n.id} className="rounded-xl border border-border p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge>{n.kind}</Badge>
                      <Badge variant="outline">{n.agent}</Badge>
                    </div>
                    <span className="text-xs text-muted-foreground">{n.createdAt.slice(0, 10)}</span>
                  </div>
                  <p className="mt-1.5">{n.statement}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

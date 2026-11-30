"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { GrowthExperiment } from "@/lib/nightshift/growth/experiments";
import type { LandingAuditReport } from "@/lib/nightshift/growth/seo-audit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function GrowthConsole({
  slug,
  seoAudit,
  initialExperiments,
}: {
  slug: string;
  seoAudit: LandingAuditReport | null;
  initialExperiments: GrowthExperiment[];
}) {
  const [experiments, setExperiments] = useState(initialExperiments);
  const [hypothesis, setHypothesis] = useState("");
  const [metric, setMetric] = useState("Waitlist conversion");
  const [variantA, setVariantA] = useState("Start free trial");
  const [variantB, setVariantB] = useState("Get instant demo");
  const [impact, setImpact] = useState("8");
  const [confidence, setConfidence] = useState("7");
  const [effort, setEffort] = useState("3");
  const [busy, setBusy] = useState(false);

  async function addExperiment(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/nightshift/${slug}/growth`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          hypothesis,
          metric,
          variantA,
          variantB,
          impact: Number(impact) || 5,
          confidence: Number(confidence) || 5,
          effort: Number(effort) || 5,
        }),
      });
      const data = (await res.json()) as { experiment?: GrowthExperiment; error?: string };
      if (!res.ok || !data.experiment) throw new Error(data.error ?? "Failed to create experiment");
      setExperiments((prev) => [data.experiment!, ...prev].sort((a, b) => b.iceScore - a.iceScore));
      setHypothesis("");
      toast.success("Experiment added to ICE backlog");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {seoAudit && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>Landing page SEO & conversion audit</CardTitle>
              <CardDescription>
                {seoAudit.wordCount} visible words · Title {seoAudit.titleLength} chars · Meta desc{" "}
                {seoAudit.metaDescriptionLength} chars
              </CardDescription>
            </div>
            <Badge variant={seoAudit.score >= 80 ? "default" : "secondary"}>
              {seoAudit.score}/100 ({seoAudit.grade})
            </Badge>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {seoAudit.checks.map((c) => (
              <div key={c.id} className="flex items-start justify-between gap-2 rounded-xl border border-border p-3 text-xs">
                <div>
                  <p className="font-medium">{c.id}</p>
                  <p className="text-muted-foreground">{c.message}</p>
                </div>
                <Badge variant={c.passed ? "default" : "outline"}>{c.passed ? "Pass" : "Fix"}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Log growth experiment (ICE scored)</CardTitle>
          <CardDescription>Rank hypotheses by Impact × Confidence / Effort.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={addExperiment} className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <Label htmlFor="exp-hyp">Hypothesis</Label>
              <Input
                id="exp-hyp"
                value={hypothesis}
                onChange={(e) => setHypothesis(e.target.value)}
                placeholder="Outcome-focused hero CTA increases waitlist signups by 20%"
                required
              />
            </div>
            <div>
              <Label htmlFor="exp-metric">Primary metric</Label>
              <Input id="exp-metric" value={metric} onChange={(e) => setMetric(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="exp-a">Control (A)</Label>
              <Input id="exp-a" value={variantA} onChange={(e) => setVariantA(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="exp-b">Challenger (B)</Label>
              <Input id="exp-b" value={variantB} onChange={(e) => setVariantB(e.target.value)} required />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <Label htmlFor="exp-i">I</Label>
                <Input id="exp-i" type="number" min={1} max={10} value={impact} onChange={(e) => setImpact(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="exp-c">C</Label>
                <Input id="exp-c" type="number" min={1} max={10} value={confidence} onChange={(e) => setConfidence(e.target.value)} />
              </div>
              <div>
                <Label htmlFor="exp-e">E</Label>
                <Input id="exp-e" type="number" min={1} max={10} value={effort} onChange={(e) => setEffort(e.target.value)} />
              </div>
            </div>
            <div className="sm:col-span-3">
              <Button type="submit" disabled={busy}>
                Add experiment
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Prioritized experiments ({experiments.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {experiments.length === 0 ? (
            <p className="text-sm text-muted-foreground">No growth experiments logged yet.</p>
          ) : (
            experiments.map((exp) => (
              <div key={exp.id} className="rounded-xl border border-border p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{exp.hypothesis}</p>
                  <Badge>ICE {exp.iceScore}</Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  Metric: {exp.metric} · A: &quot;{exp.variantA}&quot; vs B: &quot;{exp.variantB}&quot;
                </p>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

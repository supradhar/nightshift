"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AGENT_KEYS, type AgentKey } from "@/lib/nightshift/types";
import type { AgentSandboxPreview } from "@/lib/nightshift/intelligence/sandbox-runner";
import type { PersonaFeedback } from "@/lib/nightshift/intelligence/persona-simulator";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

export function SandboxConsole({
  slug,
  initialPreview,
  initialPersonas,
}: {
  slug: string;
  initialPreview: AgentSandboxPreview;
  initialPersonas: PersonaFeedback[];
}) {
  const [agent, setAgent] = useState<AgentKey>(initialPreview.agent);
  const [preview, setPreview] = useState(initialPreview);
  const [personas, setPersonas] = useState(initialPersonas);
  const [customCopy, setCustomCopy] = useState("");
  const [busy, setBusy] = useState(false);

  async function runPreview(nextAgent = agent) {
    setBusy(true);
    try {
      const res = await fetch(`/api/nightshift/${slug}/sandbox`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agent: nextAgent, copyText: customCopy || undefined }),
      });
      const data = (await res.json()) as {
        preview?: AgentSandboxPreview;
        personas?: PersonaFeedback[];
        error?: string;
      };
      if (!res.ok || !data.preview) throw new Error(data.error ?? "Sandbox preview failed");
      setPreview(data.preview);
      setPersonas(data.personas ?? []);
      toast.success(`Simulated ${data.preview.agentName} (0 credits used)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Zero-credit agent sandbox & persona stress-test</CardTitle>
          <CardDescription>
            Preview context token allocation, contract compliance, and buyer persona reactions before spending credits.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {AGENT_KEYS.map((key) => (
              <Button
                key={key}
                size="sm"
                variant={agent === key ? "default" : "outline"}
                disabled={busy}
                onClick={() => {
                  setAgent(key);
                  void runPreview(key);
                }}
              >
                {key}
              </Button>
            ))}
          </div>

          <div>
            <label htmlFor="sb-copy" className="mb-1.5 block text-xs font-medium text-muted-foreground">
              Optional custom copy to test against buyer personas (defaults to agent draft)
            </label>
            <Textarea
              id="sb-copy"
              rows={3}
              value={customCopy}
              onChange={(e) => setCustomCopy(e.target.value)}
              placeholder="Paste landing hero copy or outreach pitch..."
            />
          </div>
          <Button size="sm" onClick={() => runPreview(agent)} disabled={busy}>
            Re-run persona stress-test
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-4">
        <Metric title="Prompt budget" value={`${preview.promptTokens} tok`} />
        <Metric title="Included sections" value={String(preview.includedContextSections.length)} />
        <Metric title="Draft score" value={`${preview.draftEvaluation.score}/100`} />
        <Metric title="Contract" value={preview.contractCheck.compliant ? "Compliant" : "Needs sections"} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Buyer persona resonance</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {personas.map((p) => (
            <div key={p.personaId} className="rounded-xl border border-border p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium">{p.personaName}</span>
                <Badge variant={p.resonanceScore >= 70 ? "default" : "secondary"}>{p.resonanceScore}/100</Badge>
              </div>
              <p className="mt-1 text-muted-foreground">Objection: {p.likelyObjections[0]}</p>
              <p className="mt-1 font-medium">Tip: {p.suggestedFix}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Draft preview ({preview.agentName})</CardTitle>
        </CardHeader>
        <CardContent>
          <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-xl border border-border bg-muted/30 p-4 font-mono text-xs">
            {preview.draftPreview}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}

function Metric({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{title}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}

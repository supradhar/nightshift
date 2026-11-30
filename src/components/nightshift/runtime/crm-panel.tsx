"use client";

import { useState } from "react";
import { toast } from "sonner";
import { DEAL_STAGES, type DealStage } from "@/lib/nightshift/runtime/constants";
import type { CrmDeal, PipelineSummary } from "@/lib/nightshift/runtime/crm";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CrmPanel({
  slug,
  initialDeals,
  initialSummary,
}: {
  slug: string;
  initialDeals: CrmDeal[];
  initialSummary: PipelineSummary;
}) {
  const [deals, setDeals] = useState(initialDeals);
  const [summary, setSummary] = useState(initialSummary);
  const [title, setTitle] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [valueUsd, setValueUsd] = useState("500");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const res = await fetch(`/api/c/${slug}/crm`);
    if (res.ok) {
      const data = (await res.json()) as { deals: CrmDeal[]; summary: PipelineSummary };
      setDeals(data.deals);
      setSummary(data.summary);
    }
  }

  async function createDeal(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/c/${slug}/crm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          contactName,
          contactEmail,
          companyName,
          valueUsd: Number(valueUsd) || 0,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Failed to add deal");
      setTitle("");
      setContactName("");
      setContactEmail("");
      setCompanyName("");
      await refresh();
      toast.success("Deal added to pipeline");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  async function moveStage(dealId: string, stage: DealStage) {
    const res = await fetch(`/api/c/${slug}/crm`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dealId, stage }),
    });
    if (res.ok) {
      await refresh();
      toast.success(`Moved deal to ${stage}`);
    }
  }

  return (
    <div className="mt-6 space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatBox label="Open pipeline" value={`$${summary.rawOpenPipelineUsd.toLocaleString()}`} />
        <StatBox label="Weighted forecast" value={`$${summary.weightedPipelineUsd.toLocaleString()}`} />
        <StatBox label="Closed won" value={`$${summary.closedWonUsd.toLocaleString()}`} />
        <StatBox label="Win rate" value={summary.winRatePct === null ? "—" : `${summary.winRatePct}%`} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add pipeline deal</CardTitle>
          <CardDescription>Deals are automatically scored by value, email domain, and stage.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={createDeal} className="grid gap-3 sm:grid-cols-5">
            <div>
              <Label htmlFor="deal-title">Deal</Label>
              <Input id="deal-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Annual plan" required />
            </div>
            <div>
              <Label htmlFor="deal-contact">Contact</Label>
              <Input id="deal-contact" value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder="Alex Rivera" required />
            </div>
            <div>
              <Label htmlFor="deal-email">Email</Label>
              <Input id="deal-email" type="email" value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} placeholder="alex@acme.com" required />
            </div>
            <div>
              <Label htmlFor="deal-value">Value ($)</Label>
              <Input id="deal-value" type="number" value={valueUsd} onChange={(e) => setValueUsd(e.target.value)} required />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={busy} className="w-full">
                Add deal
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-3">
        {deals.length === 0 ? (
          <p className="text-sm text-muted-foreground">No CRM deals yet.</p>
        ) : (
          deals.map((deal) => (
            <div key={deal.id} className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-medium">{deal.title}</p>
                  <Badge variant="secondary">Score {deal.score}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {deal.contactName} ({deal.contactEmail}) · ${deal.valueUsd.toLocaleString()}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DEAL_STAGES.map((stage) => (
                  <Button
                    key={stage}
                    size="sm"
                    variant={deal.stage === stage ? "default" : "outline"}
                    onClick={() => moveStage(deal.id, stage)}
                  >
                    {stage}
                  </Button>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}

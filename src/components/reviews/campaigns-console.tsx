"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { Location } from "@/lib/reviews/types";
import { buildCampaignTrackingUrl, type CampaignChannel } from "@/lib/reviews/analytics/campaign-utils";
import type { ReviewCampaign } from "@/lib/reviews/analytics/campaigns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function CampaignsConsole({
  baseUrl,
  locations,
  initialCampaigns,
}: {
  baseUrl: string;
  locations: Location[];
  initialCampaigns: ReviewCampaign[];
}) {
  const [campaigns, setCampaigns] = useState(initialCampaigns);
  const [locationId, setLocationId] = useState(locations[0]?.id ?? "");
  const [name, setName] = useState("");
  const [channel, setChannel] = useState<CampaignChannel>("qr");
  const [sourceTag, setSourceTag] = useState("table_tent");
  const [variantA, setVariantA] = useState("How was your visit today?");
  const [variantB, setVariantB] = useState("Tap a star to share quick feedback.");
  const [busy, setBusy] = useState(false);

  const locById = new Map(locations.map((l) => [l.id, l]));

  async function createCampaign(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/reviews/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locationId, name, channel, sourceTag, variantA, variantB }),
      });
      const data = (await res.json()) as { campaign?: ReviewCampaign; error?: string };
      if (!res.ok || !data.campaign) throw new Error(data.error ?? "Failed to create campaign");
      setCampaigns((prev) => [data.campaign!, ...prev]);
      setName("");
      toast.success("Policy-checked campaign created");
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
          <CardTitle>Create attribution & tagline experiment</CardTitle>
          <CardDescription>All copy is automatically checked against anti-review-gating rules.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={createCampaign} className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="cmp-loc">Location</Label>
              <select
                id="cmp-loc"
                value={locationId}
                onChange={(e) => setLocationId(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="cmp-name">Campaign name</Label>
              <Input id="cmp-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Front desk QR Q4" required />
            </div>
            <div>
              <Label htmlFor="cmp-channel">Channel</Label>
              <select
                id="cmp-channel"
                value={channel}
                onChange={(e) => setChannel(e.target.value as CampaignChannel)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="qr">QR</option>
                <option value="sms">SMS</option>
                <option value="email">Email</option>
                <option value="receipt">Receipt</option>
                <option value="table_tent">Table tent</option>
              </select>
            </div>
            <div>
              <Label htmlFor="cmp-tag">Source tag</Label>
              <Input id="cmp-tag" value={sourceTag} onChange={(e) => setSourceTag(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="cmp-a">Variant A tagline</Label>
              <Input id="cmp-a" value={variantA} onChange={(e) => setVariantA(e.target.value)} required />
            </div>
            <div>
              <Label htmlFor="cmp-b">Variant B tagline</Label>
              <Input id="cmp-b" value={variantB} onChange={(e) => setVariantB(e.target.value)} required />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={busy || locations.length === 0}>
                Create campaign
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-3">
        {campaigns.length === 0 ? (
          <p className="text-sm text-muted-foreground">No attribution campaigns created yet.</p>
        ) : (
          campaigns.map((cmp) => {
            const loc = locById.get(cmp.locationId);
            const trackingUrl = loc ? buildCampaignTrackingUrl(baseUrl, loc.slug, cmp.sourceTag) : "";
            return (
              <div key={cmp.id} className="rounded-2xl border border-border bg-card p-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">{cmp.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {loc?.name ?? cmp.locationId} · {cmp.channel}
                    </p>
                  </div>
                  <Badge variant={cmp.active ? "default" : "outline"}>{cmp.active ? "Active" : "Paused"}</Badge>
                </div>
                {trackingUrl && <p className="mt-2 break-all font-mono text-xs text-muted-foreground">{trackingUrl}</p>}
                <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                  <div className="rounded-lg border border-border p-2">A: {cmp.variantA}</div>
                  <div className="rounded-lg border border-border p-2">B: {cmp.variantB}</div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

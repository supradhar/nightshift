"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { FeatureFlag } from "@/lib/platform/feature-flags";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function FlagsConsole({ initialFlags }: { initialFlags: FeatureFlag[] }) {
  const [flags, setFlags] = useState(initialFlags);

  async function toggleFlag(flag: FeatureFlag) {
    const res = await fetch("/api/admin/flags", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        key: flag.key,
        enabled: !flag.enabled,
        rolloutPct: !flag.enabled ? 100 : 0,
      }),
    });
    const data = (await res.json()) as { flag?: FeatureFlag; error?: string };
    if (!res.ok || !data.flag) {
      toast.error(data.error ?? "Update failed");
      return;
    }
    setFlags((prev) => prev.map((f) => (f.key === data.flag!.key ? data.flag! : f)));
    toast.success(`${data.flag.key} ${data.flag.enabled ? "enabled" : "disabled"}`);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Feature flags & rollouts</CardTitle>
        <CardDescription>Toggle progressive feature rollouts across Nightshift, FlowForge, and TapReview.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {flags.map((flag) => (
          <div key={flag.key} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3 text-sm">
            <div>
              <p className="font-mono text-xs font-medium">{flag.key}</p>
              <p className="text-xs text-muted-foreground">{flag.description}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline">{flag.rolloutPct}%</Badge>
              <Button size="sm" variant={flag.enabled ? "default" : "outline"} onClick={() => toggleFlag(flag)}>
                {flag.enabled ? "Enabled" : "Disabled"}
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

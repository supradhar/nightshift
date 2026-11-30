"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { DsarExportBundle } from "@/lib/platform/gdpr";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ComplianceConsole() {
  const [email, setEmail] = useState("");
  const [bundle, setBundle] = useState<DsarExportBundle | null>(null);
  const [busy, setBusy] = useState(false);

  async function runExport(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/compliance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json()) as { bundle?: DsarExportBundle; error?: string };
      if (!res.ok || !data.bundle) throw new Error(data.error ?? "Export failed");
      setBundle(data.bundle);
      toast.success("DSAR bundle generated");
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
          <CardTitle>GDPR / DSAR data export</CardTitle>
          <CardDescription>
            Export all records associated with a customer or founder email across TapReview and Nightshift.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={runExport} className="flex flex-wrap items-end gap-3">
            <div className="min-w-64 flex-1">
              <Label htmlFor="dsar-email">Subject email</Label>
              <Input
                id="dsar-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="customer@example.com"
                required
              />
            </div>
            <Button type="submit" disabled={busy}>
              Generate DSAR bundle
            </Button>
          </form>
        </CardContent>
      </Card>

      {bundle && (
        <Card>
          <CardHeader>
            <CardTitle>Exported bundle ({bundle.subjectEmail})</CardTitle>
            <CardDescription>Subject hash: {bundle.subjectHash}</CardDescription>
          </CardHeader>
          <CardContent>
            <pre className="max-h-96 overflow-auto rounded-xl border border-border bg-muted/30 p-4 font-mono text-xs">
              {JSON.stringify(bundle, null, 2)}
            </pre>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

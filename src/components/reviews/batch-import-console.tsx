"use client";

import { useState } from "react";
import { toast } from "sonner";
import { UploadIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

const SAMPLE_CSV = [
  "name,google_review_url,tagline,notify_email,accent",
  "Downtown Cafe,https://g.page/r/example1/review,How was your coffee today?,owner@example.com,#18181b",
  "Northside Dental,https://g.page/r/example2/review,How was your visit with us?,desk@example.com,#0f766e",
].join("\n");

export function BatchImportConsole({ remainingSlots }: { remainingSlots: number }) {
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [result, setResult] = useState<{
    validCount?: number;
    createdCount?: number;
    skippedForPlanLimit?: number;
    errors: Array<{ row: number; reason: string }>;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  async function runImport(dryRun: boolean) {
    setBusy(true);
    try {
      const res = await fetch("/api/reviews/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvText, dryRun }),
      });
      const data = (await res.json()) as {
        validCount?: number;
        createdCount?: number;
        skippedForPlanLimit?: number;
        errors?: Array<{ row: number; reason: string }>;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Import failed");
      setResult({
        validCount: data.validCount,
        createdCount: data.createdCount,
        skippedForPlanLimit: data.skippedForPlanLimit,
        errors: data.errors ?? [],
      });
      toast.success(dryRun ? "CSV validated" : `Imported ${data.createdCount ?? 0} location(s)`);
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
          <CardTitle className="flex items-center justify-between gap-2">
            <span>Bulk CSV location importer</span>
            <Badge variant="outline">{remainingSlots} slot(s) remaining on plan</Badge>
          </CardTitle>
          <CardDescription>
            Paste CSV with columns: name, google_review_url, tagline, notify_email, accent.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Textarea
            rows={7}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="font-mono text-xs"
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => runImport(true)} disabled={busy}>
              Validate CSV (dry run)
            </Button>
            <Button onClick={() => runImport(false)} disabled={busy || remainingSlots === 0}>
              <UploadIcon data-icon="inline-start" /> Import locations
            </Button>
          </div>
        </CardContent>
      </Card>

      {result && (
        <Card>
          <CardHeader>
            <CardTitle>Import summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {result.validCount !== undefined && <p>Valid rows: {result.validCount}</p>}
            {result.createdCount !== undefined && <p>Created locations: {result.createdCount}</p>}
            {result.skippedForPlanLimit ? (
              <p className="text-amber-600">Skipped due to plan limit: {result.skippedForPlanLimit}</p>
            ) : null}
            {result.errors.map((err, idx) => (
              <p key={idx} className="text-xs text-destructive">
                Row {err.row}: {err.reason}
              </p>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

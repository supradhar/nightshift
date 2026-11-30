"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CopyIcon, PrinterIcon } from "lucide-react";
import type { Location } from "@/lib/reviews/types";
import { buildShareScripts, POSTER_SPECS, type PosterFormat } from "@/lib/reviews/analytics/qr-poster";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function PrintStudio({
  baseUrl,
  locations,
}: {
  baseUrl: string;
  locations: Location[];
}) {
  const [locationId, setLocationId] = useState(locations[0]?.id ?? "");
  const [format, setFormat] = useState<PosterFormat>("a5");
  const active = locations.find((l) => l.id === locationId) ?? locations[0];
  const scripts = active ? buildShareScripts(active, baseUrl) : null;

  async function copyText(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Copied ${label}`);
    } catch {
      toast.error("Clipboard copy unavailable");
    }
  }

  if (!active || !scripts) {
    return <p className="text-sm text-muted-foreground">Add a location first to generate QR posters and scripts.</p>;
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Poster & script generator</CardTitle>
          <CardDescription>Select a location and print format for QR counter signs and outreach templates.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="ps-loc" className="mb-1.5 block text-sm font-medium">
              Location
            </label>
            <select
              id="ps-loc"
              value={active.id}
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
            <label htmlFor="ps-fmt" className="mb-1.5 block text-sm font-medium">
              Print size
            </label>
            <select
              id="ps-fmt"
              value={format}
              onChange={(e) => setFormat(e.target.value as PosterFormat)}
              className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
            >
              {Object.values(POSTER_SPECS).map((spec) => (
                <option key={spec.format} value={spec.format}>
                  {spec.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <Button render={<a href={`/dashboard/locations/${active.id}/print`} />} className="w-full">
              <PrinterIcon data-icon="inline-start" /> Open print view
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <ScriptCard title="SMS follow-up script" text={scripts.sms} onCopy={() => copyText("SMS script", scripts.sms)} />
        <ScriptCard
          title="Receipt footer text"
          text={scripts.receiptFooter}
          onCopy={() => copyText("receipt footer", scripts.receiptFooter)}
        />
        <ScriptCard
          title="Email follow-up script"
          text={`Subject: ${scripts.emailSubject}\n\n${scripts.emailBody}`}
          onCopy={() => copyText("email script", `Subject: ${scripts.emailSubject}\n\n${scripts.emailBody}`)}
        />
        <ScriptCard title="Tagged QR URL" text={scripts.qrUrl} onCopy={() => copyText("QR URL", scripts.qrUrl)} />
      </div>
    </div>
  );
}

function ScriptCard({ title, text, onCopy }: { title: string; text: string; onCopy: () => void }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-base">{title}</CardTitle>
        <Button variant="outline" size="sm" onClick={onCopy}>
          <CopyIcon data-icon="inline-start" /> Copy
        </Button>
      </CardHeader>
      <CardContent>
        <pre className="whitespace-pre-wrap rounded-xl border border-border bg-muted/30 p-3 font-mono text-xs">
          {text}
        </pre>
      </CardContent>
    </Card>
  );
}

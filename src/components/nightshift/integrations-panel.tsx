"use client";

import { toast } from "sonner";
import { CopyIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function IntegrationsPanel({
  snippets,
}: {
  snippets: {
    curlCreateDeal: string;
    tsVerifyWebhook: string;
    openApiUrl: string;
    icsCalendarUrl: string;
  };
}) {
  async function copy(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Copied ${label}`);
    } catch {
      toast.error("Clipboard copy unavailable");
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">OpenAPI 3.1 Specification</CardTitle>
            <CardDescription className="break-all font-mono text-xs">{snippets.openApiUrl}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" size="sm" render={<a href={snippets.openApiUrl} target="_blank" rel="noreferrer" />}>
              Open JSON schema
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">iCalendar (.ics) Feed</CardTitle>
            <CardDescription className="break-all font-mono text-xs">{snippets.icsCalendarUrl}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" size="sm" render={<a href={snippets.icsCalendarUrl} />}>
              Download .ics feed
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">Create CRM Deal via REST API</CardTitle>
            <CardDescription>Authenticate with a scoped Bearer token from /c/[slug]/app/webhooks.</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => copy("curl command", snippets.curlCreateDeal)}>
            <CopyIcon data-icon="inline-start" /> Copy
          </Button>
        </CardHeader>
        <CardContent>
          <pre className="overflow-x-auto rounded-xl border border-border bg-muted/30 p-3 font-mono text-xs">
            {snippets.curlCreateDeal}
          </pre>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">Verify Outbound Webhook Signature (Node/TS)</CardTitle>
            <CardDescription>Validates the X-Nightshift-Signature HMAC-SHA256 header.</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => copy("webhook verifier", snippets.tsVerifyWebhook)}>
            <CopyIcon data-icon="inline-start" /> Copy
          </Button>
        </CardHeader>
        <CardContent>
          <pre className="overflow-x-auto rounded-xl border border-border bg-muted/30 p-3 font-mono text-xs">
            {snippets.tsVerifyWebhook}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}

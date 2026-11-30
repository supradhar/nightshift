"use client";

import { useState } from "react";
import { toast } from "sonner";
import { KeyRoundIcon, SendIcon, Trash2Icon, WebhookIcon } from "lucide-react";
import {
  API_KEY_SCOPES,
  WEBHOOK_EVENTS,
  type ApiKeyScope,
  type WebhookEventType,
} from "@/lib/nightshift/runtime/constants";
import type { WebhookDelivery } from "@/lib/nightshift/runtime/webhooks";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface MaskedWebhook {
  id: string;
  url: string;
  description: string;
  secret: string;
  events: WebhookEventType[];
  enabled: boolean;
  createdAt: string;
  lastTriggeredAt?: string;
}

interface SafeApiKey {
  id: string;
  name: string;
  prefix: string;
  scopes: ApiKeyScope[];
  revoked: boolean;
  expiresAt?: string;
  lastUsedAt?: string;
  createdAt: string;
}

export function WebhooksPanel({
  slug,
  initialWebhooks,
  initialDeliveries,
  initialKeys,
}: {
  slug: string;
  initialWebhooks: MaskedWebhook[];
  initialDeliveries: WebhookDelivery[];
  initialKeys: SafeApiKey[];
}) {
  const [webhooks, setWebhooks] = useState(initialWebhooks);
  const [deliveries, setDeliveries] = useState(initialDeliveries);
  const [keys, setKeys] = useState(initialKeys);
  const [url, setUrl] = useState("");
  const [desc, setDesc] = useState("");
  const [selectedEvents, setSelectedEvents] = useState<WebhookEventType[]>(["record.created", "order.paid"]);
  const [keyName, setKeyName] = useState("");
  const [keyScopes, setKeyScopes] = useState<ApiKeyScope[]>(["read", "write"]);
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function createWebhook(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/c/${slug}/webhooks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", url, description: desc, events: selectedEvents }),
      });
      const data = (await res.json()) as { webhook?: MaskedWebhook; error?: string };
      if (!res.ok || !data.webhook) throw new Error(data.error ?? "Failed to create webhook");
      setWebhooks((prev) => [data.webhook!, ...prev]);
      setUrl("");
      setDesc("");
      toast.success("Webhook endpoint registered");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  async function pingAll() {
    setBusy(true);
    try {
      const res = await fetch(`/api/c/${slug}/webhooks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ping" }),
      });
      const data = (await res.json()) as { deliveries?: WebhookDelivery[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Ping failed");
      if (data.deliveries?.length) {
        setDeliveries((prev) => [...data.deliveries!, ...prev].slice(0, 50));
      }
      toast.success(`Dispatched ${data.deliveries?.length ?? 0} test ping(s)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ping failed");
    } finally {
      setBusy(false);
    }
  }

  async function removeWebhook(id: string) {
    const res = await fetch(`/api/c/${slug}/webhooks?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setWebhooks((prev) => prev.filter((w) => w.id !== id));
      toast.success("Webhook removed");
    }
  }

  async function issueKey(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/c/${slug}/keys`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: keyName || "API Client", scopes: keyScopes }),
      });
      const data = (await res.json()) as { plaintextKey?: string; key?: SafeApiKey; error?: string };
      if (!res.ok || !data.key) throw new Error(data.error ?? "Failed to issue API key");
      setKeys((prev) => [data.key!, ...prev]);
      setRevealedKey(data.plaintextKey ?? null);
      setKeyName("");
      toast.success("API key issued — copy it now");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Key creation failed");
    } finally {
      setBusy(false);
    }
  }

  async function revokeKey(id: string) {
    const res = await fetch(`/api/c/${slug}/keys?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setKeys((prev) => prev.map((k) => (k.id === id ? { ...k, revoked: true } : k)));
      toast.success("API key revoked");
    }
  }

  return (
    <div className="mt-6 space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <WebhookIcon className="size-4" /> Outbound webhooks
            </CardTitle>
            <CardDescription>Signed with HMAC-SHA256 via X-Nightshift-Signature.</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={pingAll} disabled={busy || webhooks.length === 0}>
            <SendIcon data-icon="inline-start" /> Test ping
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={createWebhook} className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="wh-url">Endpoint URL</Label>
              <Input
                id="wh-url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com/hook"
                required
              />
            </div>
            <div>
              <Label htmlFor="wh-desc">Description</Label>
              <Input id="wh-desc" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="CRM sync" />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={busy} className="w-full">
                Add webhook
              </Button>
            </div>
            <div className="flex flex-wrap gap-2 sm:col-span-3">
              {WEBHOOK_EVENTS.map((ev) => {
                const active = selectedEvents.includes(ev);
                return (
                  <button
                    key={ev}
                    type="button"
                    onClick={() =>
                      setSelectedEvents((prev) =>
                        active ? prev.filter((item) => item !== ev) : [...prev, ev],
                      )
                    }
                    className={`rounded-full border px-2.5 py-0.5 text-xs ${
                      active ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"
                    }`}
                  >
                    {ev}
                  </button>
                );
              })}
            </div>
          </form>

          <div className="space-y-2">
            {webhooks.map((wh) => (
              <div key={wh.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3 text-sm">
                <div>
                  <p className="font-mono text-xs">{wh.url}</p>
                  <p className="text-xs text-muted-foreground">
                    {wh.events.join(", ")} · Secret: {wh.secret}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => removeWebhook(wh.id)}>
                  <Trash2Icon className="size-4" />
                </Button>
              </div>
            ))}
          </div>

          {deliveries.length > 0 && (
            <div className="space-y-2 pt-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Recent deliveries</p>
              {deliveries.slice(0, 8).map((d) => (
                <div key={d.id} className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2 text-xs">
                  <span className="font-mono">{d.event}</span>
                  <span>{d.durationMs}ms</span>
                  <Badge variant={d.ok ? "default" : "destructive"}>{d.ok ? `HTTP ${d.statusCode}` : d.error ?? "Failed"}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRoundIcon className="size-4" /> Scoped API keys
          </CardTitle>
          <CardDescription>Use Bearer tokens to automate records, CRM deals, and webhooks.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {revealedKey && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
              <p className="font-medium">Save this key now — it will not be shown again:</p>
              <code className="mt-1 block break-all font-mono">{revealedKey}</code>
            </div>
          )}
          <form onSubmit={issueKey} className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="key-name">Key label</Label>
              <Input id="key-name" value={keyName} onChange={(e) => setKeyName(e.target.value)} placeholder="Zapier / Script" />
            </div>
            <div className="flex flex-wrap items-end gap-1.5">
              {API_KEY_SCOPES.map((sc) => {
                const active = keyScopes.includes(sc);
                return (
                  <button
                    key={sc}
                    type="button"
                    onClick={() =>
                      setKeyScopes((prev) => (active ? prev.filter((x) => x !== sc) : [...prev, sc]))
                    }
                    className={`rounded-md border px-2 py-1 text-xs ${
                      active ? "border-foreground bg-foreground text-background" : "border-border text-muted-foreground"
                    }`}
                  >
                    {sc}
                  </button>
                );
              })}
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={busy} className="w-full">
                Issue API key
              </Button>
            </div>
          </form>

          <div className="space-y-2">
            {keys.map((k) => (
              <div key={k.id} className="flex items-center justify-between rounded-xl border border-border p-3 text-sm">
                <div>
                  <p className="font-medium">{k.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {k.prefix}… · scopes: {k.scopes.join(", ")}
                  </p>
                </div>
                {k.revoked ? (
                  <Badge variant="outline">Revoked</Badge>
                ) : (
                  <Button variant="outline" size="sm" onClick={() => revokeKey(k.id)}>
                    Revoke
                  </Button>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

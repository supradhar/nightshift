"use client";

import { useState } from "react";
import { toast } from "sonner";
import { LockIcon, Trash2Icon } from "lucide-react";
import type { MaskedVaultSecret } from "@/lib/engine/advanced/secrets-vault";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function SecretsConsole({ initialSecrets }: { initialSecrets: MaskedVaultSecret[] }) {
  const [secrets, setSecrets] = useState(initialSecrets);
  const [name, setName] = useState("");
  const [value, setValue] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  async function saveSecret(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/secrets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, value, description }),
      });
      const data = (await res.json()) as { secret?: MaskedVaultSecret; error?: string };
      if (!res.ok || !data.secret) throw new Error(data.error ?? "Failed to store secret");
      setSecrets((prev) => {
        const filtered = prev.filter((s) => s.name !== data.secret!.name);
        return [...filtered, data.secret!].sort((a, b) => a.name.localeCompare(b.name));
      });
      setName("");
      setValue("");
      setDescription("");
      toast.success(`Stored encrypted secret ${data.secret.name}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function removeSecret(id: string) {
    const res = await fetch(`/api/admin/secrets?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setSecrets((prev) => prev.filter((s) => s.id !== id));
      toast.success("Secret deleted");
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LockIcon className="size-4" /> Store encrypted workflow secret
          </CardTitle>
          <CardDescription>
            Secrets are encrypted with AES-256-GCM before persisting and referenced via{" "}
            <code className="font-mono">{"{{secrets.KEY_NAME}}"}</code>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={saveSecret} className="grid gap-3 sm:grid-cols-4">
            <div>
              <Label htmlFor="sec-name">Key name</Label>
              <Input
                id="sec-name"
                value={name}
                onChange={(e) => setName(e.target.value.toUpperCase())}
                placeholder="SLACK_TOKEN"
                required
              />
            </div>
            <div>
              <Label htmlFor="sec-val">Secret value</Label>
              <Input
                id="sec-val"
                type="password"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="xoxb-..."
                required
              />
            </div>
            <div>
              <Label htmlFor="sec-desc">Description</Label>
              <Input
                id="sec-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Alerts bot token"
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={busy} className="w-full">
                Encrypt & save
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Vaulted secrets ({secrets.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {secrets.length === 0 ? (
            <p className="text-sm text-muted-foreground">No secrets stored yet.</p>
          ) : (
            secrets.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-2 rounded-xl border border-border p-3 text-sm">
                <div>
                  <p className="font-mono text-xs font-medium">{s.name}</p>
                  <p className="text-xs text-muted-foreground">{s.description || "No description"}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono text-xs">
                    {s.maskedPreview}
                  </Badge>
                  <Button variant="ghost" size="sm" onClick={() => removeSecret(s.id)}>
                    <Trash2Icon className="size-4" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

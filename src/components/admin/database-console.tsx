"use client";

import { useState } from "react";
import { toast } from "sonner";
import { DatabaseIcon, DownloadIcon, PlayIcon, RefreshCwIcon } from "lucide-react";
import type { DatabaseDiagnostics } from "@/lib/db/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface MigrationSummary {
  id: string;
  version: number;
  name: string;
  description: string;
  checksum: string;
  statements: number;
}

export function DatabaseConsole({
  initialDiagnostics,
  migrations,
}: {
  initialDiagnostics: DatabaseDiagnostics;
  migrations: MigrationSummary[];
}) {
  const [diag, setDiag] = useState(initialDiagnostics);
  const [busy, setBusy] = useState<string | null>(null);

  async function refresh() {
    setBusy("refresh");
    try {
      const res = await fetch("/api/admin/db");
      if (!res.ok) throw new Error("Failed to fetch database status");
      const data = (await res.json()) as { diagnostics: DatabaseDiagnostics };
      setDiag(data.diagnostics);
      toast.success("Database diagnostics refreshed");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Refresh failed");
    } finally {
      setBusy(null);
    }
  }

  async function runAction(action: "migrate" | "sync") {
    setBusy(action);
    try {
      const res = await fetch("/api/admin/db", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json()) as { error?: string; ok?: boolean };
      if (!res.ok) throw new Error(data.error ?? `Action ${action} failed`);
      toast.success(action === "migrate" ? "Pending migrations applied" : "JSON data synced to PostgreSQL");
      await refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Operation failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Badge variant={diag.configured ? "default" : "secondary"}>
            Backend: {diag.backend.toUpperCase()}
          </Badge>
          <Badge variant={diag.reachable ? "default" : "outline"}>
            {diag.reachable ? `Connected (${diag.latencyMs ?? 0}ms)` : "Local JSON mode"}
          </Badge>
          <Badge variant="outline">
            Schema v{diag.migrationVersion} ({diag.pendingMigrations} pending)
          </Badge>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={refresh} disabled={busy !== null}>
            <RefreshCwIcon data-icon="inline-start" />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            render={<a href="/api/admin/db?format=sql" download="nightshift-schema.sql" />}
          >
            <DownloadIcon data-icon="inline-start" />
            Export SQL
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => runAction("migrate")}
            disabled={!diag.reachable || busy !== null}
          >
            <PlayIcon data-icon="inline-start" />
            Apply migrations
          </Button>
          <Button
            size="sm"
            onClick={() => runAction("sync")}
            disabled={!diag.reachable || busy !== null}
          >
            <DatabaseIcon data-icon="inline-start" />
            Sync JSON → Neon
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Connection details</CardTitle>
          <CardDescription>
            {diag.parsedUrl
              ? `${diag.parsedUrl.rawMasked}${diag.parsedUrl.isNeon ? " (Neon Serverless)" : ""}`
              : "DATABASE_URL is not configured. The app runs against ./data JSON stores until set."}
          </CardDescription>
        </CardHeader>
        {diag.serverVersion || diag.error ? (
          <CardContent className="text-sm text-muted-foreground">
            {diag.serverVersion ? <p>{diag.serverVersion}</p> : null}
            {diag.error ? <p className="text-destructive">{diag.error}</p> : null}
          </CardContent>
        ) : null}
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Table parity (JSON store vs PostgreSQL)</CardTitle>
          <CardDescription>Row counts across TapReview, FlowForge, and Nightshift collections.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                  <th className="py-2 pr-4">Table</th>
                  <th className="py-2 pr-4">JSON rows</th>
                  <th className="py-2 pr-4">Postgres rows</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {diag.tables.map((row) => (
                  <tr key={row.table} className="border-b border-border/50">
                    <td className="py-2 pr-4 font-mono text-xs">{row.table}</td>
                    <td className="py-2 pr-4">{row.jsonRows}</td>
                    <td className="py-2 pr-4">{row.pgRows === null ? "—" : row.pgRows}</td>
                    <td className="py-2">
                      {row.inSync === null ? (
                        <Badge variant="outline">Offline</Badge>
                      ) : row.inSync ? (
                        <Badge>Synced</Badge>
                      ) : (
                        <Badge variant="secondary">Behind</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Schema migrations</CardTitle>
          <CardDescription>Ordered DDL migrations tracked by checksum in schema_migrations.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {migrations.map((m) => (
            <div key={m.id} className="flex flex-col justify-between gap-2 rounded-lg border border-border p-3 sm:flex-row sm:items-center">
              <div>
                <p className="font-mono text-xs font-medium">{m.id}</p>
                <p className="text-sm text-muted-foreground">{m.description}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{m.statements} statements</Badge>
                <Badge variant="secondary" className="font-mono text-xs">
                  {m.checksum}
                </Badge>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

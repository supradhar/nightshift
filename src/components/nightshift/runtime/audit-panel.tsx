import type { AuditEntry, AuditVerificationResult } from "@/lib/nightshift/runtime/audit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AuditPanel({
  slug,
  entries,
  verification,
}: {
  slug: string;
  entries: AuditEntry[];
  verification: AuditVerificationResult;
}) {
  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Badge variant={verification.valid ? "default" : "destructive"}>
            {verification.valid ? "Hash chain verified" : `Integrity break at #${verification.brokenAtSeq ?? "?"}`}
          </Badge>
          <span className="text-sm text-muted-foreground">{verification.totalEntries} recorded entries</span>
        </div>
        <Button
          variant="outline"
          size="sm"
          render={<a href={`/api/c/${slug}/audit?format=csv`} download={`${slug}-audit.csv`} />}
        >
          Export CSV
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Tamper-evident activity ledger</CardTitle>
          <CardDescription>Each entry links to the previous SHA-256 hash to detect tampering.</CardDescription>
        </CardHeader>
        <CardContent>
          {entries.length === 0 ? (
            <p className="text-sm text-muted-foreground">No audit events recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {entries.map((entry) => (
                <div key={entry.id} className="rounded-xl border border-border p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono font-medium">
                      #{entry.seq} · {entry.action}
                    </span>
                    <span className="text-muted-foreground">{entry.ts}</span>
                  </div>
                  <p className="mt-1 text-muted-foreground">
                    Actor: {entry.actor} · Target: {entry.target}
                  </p>
                  <p className="mt-1 truncate font-mono text-[11px] text-muted-foreground">
                    hash={entry.entryHash}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

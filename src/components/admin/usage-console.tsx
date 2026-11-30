import type { TenantQuotaReport } from "@/lib/platform/usage-metering";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function UsageConsole({
  reports,
}: {
  reports: Array<{ companyName: string; slug: string; report: TenantQuotaReport }>;
}) {
  return (
    <div className="space-y-4">
      {reports.length === 0 ? (
        <p className="text-sm text-muted-foreground">No Nightshift companies provisioned yet.</p>
      ) : (
        reports.map(({ companyName, slug, report }) => (
          <Card key={slug}>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div>
                <CardTitle>{companyName}</CardTitle>
                <CardDescription>
                  /{slug} · Tier: {report.tier} · Month: {report.month}
                </CardDescription>
              </div>
              {report.recommendedUpgradeTier && (
                <Badge variant="destructive">Suggest upgrade → {report.recommendedUpgradeTier}</Badge>
              )}
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-5">
              {report.metrics.map((m) => (
                <div key={m.metric} className="rounded-xl border border-border p-3 text-xs">
                  <p className="font-mono font-medium">{m.metric}</p>
                  <p className="mt-1 text-sm font-semibold">
                    {m.used.toLocaleString()} / {m.limit.toLocaleString()}
                  </p>
                  <Badge variant={m.status === "exceeded" ? "destructive" : "outline"} className="mt-1">
                    {m.utilizationPct}% ({m.status})
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        ))
      )}
    </div>
  );
}

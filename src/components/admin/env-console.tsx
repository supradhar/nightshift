import type { EnvDoctorReport } from "@/lib/platform/env-doctor";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function EnvConsole({ report }: { report: EnvDoctorReport }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">NODE_ENV: {report.nodeEnv}</Badge>
        <Badge variant={report.productionReady ? "default" : "destructive"}>
          {report.productionReady ? "Production posture ready" : `${report.criticalMissing.length} critical missing`}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Environment configuration checks</CardTitle>
          <CardDescription>
            Audits security, database, AI, email, and billing keys without exposing secret values.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {report.checks.map((item) => (
            <div key={item.key} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3 text-sm">
              <div>
                <p className="font-mono text-xs font-medium">{item.key}</p>
                <p className="text-xs text-muted-foreground">{item.detail}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{item.category}</Badge>
                <Badge variant={item.configured ? "default" : item.severity === "critical" ? "destructive" : "secondary"}>
                  {item.configured ? "Configured" : item.severity}
                </Badge>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

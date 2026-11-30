import type { CompanyIntelligenceReport } from "@/lib/nightshift/intelligence/brief-analyzer";
import type { CreditForecast, ModelStats } from "@/lib/nightshift/intelligence/telemetry";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function IntelligencePanel({
  report,
  forecast,
  modelStats,
}: {
  report: CompanyIntelligenceReport;
  forecast: CreditForecast;
  modelStats: ModelStats[];
}) {
  const { vertical, suite, financial, briefGaps } = report;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Readiness score"
          value={`${report.readinessScore}/100`}
          hint={`Vertical: ${vertical.blueprint.name} (${Math.round(vertical.confidence * 100)}%)`}
        />
        <MetricCard
          label="Deliverable quality"
          value={`${suite.overallScore}/100 (${suite.overallGrade})`}
          hint={`${suite.documentsEvaluated} docs evaluated · ${Math.round(suite.coverageRatio * 100)}% coverage`}
        />
        <MetricCard
          label="Pricing benchmark"
          value={`$${financial.inferredPriceUsd}/mo`}
          hint={`Vertical starter: $${financial.suggestedPriceUsd}/mo`}
        />
        <MetricCard
          label="Credit runway"
          value={forecast.projectedDaysRemaining === null ? "Manual" : `${forecast.projectedDaysRemaining}d`}
          hint={`${forecast.creditsRemaining}/${forecast.creditsIncluded} remaining`}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Vertical blueprint: {vertical.blueprint.name}</CardTitle>
          <CardDescription>{vertical.blueprint.summary}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-6 md:grid-cols-2">
          <div className="space-y-3 text-sm">
            <p>
              <span className="font-medium">Ideal customer:</span> {vertical.blueprint.idealCustomerProfile}
            </p>
            <p>
              <span className="font-medium">Core pain:</span> {vertical.blueprint.primaryPain}
            </p>
            <div>
              <p className="mb-1.5 font-medium">Top acquisition channels</p>
              <div className="flex flex-wrap gap-1.5">
                {vertical.blueprint.topChannels.map((ch) => (
                  <Badge key={ch} variant="secondary">
                    {ch}
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2 text-sm">
            <p className="font-medium">Unit economics benchmarks</p>
            <ul className="space-y-1 text-muted-foreground">
              <li>Target LTV:CAC ratio: {vertical.blueprint.benchmarks.targetLtvCacRatio}x</li>
              <li>Max monthly churn: {vertical.blueprint.benchmarks.maxMonthlyChurnPct}%</li>
              <li>Target gross margin: {vertical.blueprint.benchmarks.targetGrossMarginPct}%</li>
              <li>Payback target: {vertical.blueprint.benchmarks.maxPaybackMonths} months</li>
              <li>Suggested Pro tier: ${vertical.blueprint.benchmarks.suggestedProPriceUsd}/mo</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      {briefGaps.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Brief & pipeline gaps ({briefGaps.length})</CardTitle>
            <CardDescription>Fixing these inputs improves agent precision across every cycle.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {briefGaps.map((gap) => (
              <div key={gap.field} className="flex items-start justify-between gap-4 rounded-lg border border-border p-3 text-sm">
                <div>
                  <p className="font-mono text-xs font-medium">{gap.field}</p>
                  <p className="text-muted-foreground">{gap.recommendation}</p>
                </div>
                <Badge variant={gap.severity === "high" ? "destructive" : "outline"}>{gap.severity}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Deliverable rubric scorecard</CardTitle>
          <CardDescription>
            Automated checks for Markdown structure, domain completeness, citations, and outbound compliance.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {suite.evaluations.length === 0 ? (
            <p className="text-sm text-muted-foreground">No agent documents generated yet.</p>
          ) : (
            suite.evaluations.map((ev) => (
              <div key={ev.docId} className="rounded-xl border border-border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">{ev.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {ev.kind} · {ev.wordCount} words · {ev.headingCount} headings · {ev.linkCount} links
                    </p>
                  </div>
                  <Badge variant={ev.score >= 80 ? "default" : "secondary"}>
                    {ev.score}/100 ({ev.grade})
                  </Badge>
                </div>
                {ev.recommendations.length > 0 && (
                  <ul className="mt-2 list-disc pl-5 text-xs text-muted-foreground">
                    {ev.recommendations.map((rec, idx) => (
                      <li key={idx}>{rec}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {modelStats.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Model telemetry</CardTitle>
            <CardDescription>Observed latency, fallback rate, and token usage for this company.</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                  <th className="py-2 pr-4">Model</th>
                  <th className="py-2 pr-4">Runs</th>
                  <th className="py-2 pr-4">Success</th>
                  <th className="py-2 pr-4">p50 / p95</th>
                  <th className="py-2">Tokens</th>
                </tr>
              </thead>
              <tbody>
                {modelStats.map((m) => (
                  <tr key={m.model} className="border-b border-border/50">
                    <td className="py-2 pr-4 font-mono text-xs">{m.model}</td>
                    <td className="py-2 pr-4">{m.runs}</td>
                    <td className="py-2 pr-4">{m.successRatePct}%</td>
                    <td className="py-2 pr-4">
                      {m.p50LatencyMs}ms / {m.p95LatencyMs}ms
                    </td>
                    <td className="py-2">{m.totalTokens.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function MetricCard({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

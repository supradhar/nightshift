import type { ConversionFunnel, FleetLocationRank } from "@/lib/reviews/analytics/cohort";
import type { FeedbackTopic, TriagedFeedback } from "@/lib/reviews/analytics/triage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AnalyticsConsole({
  fleet,
  funnels,
  triaged,
  byTopic,
}: {
  fleet: FleetLocationRank[];
  funnels: Array<{ name: string } & ConversionFunnel>;
  triaged: TriagedFeedback[];
  byTopic: Record<FeedbackTopic, number>;
}) {
  const totalViews = funnels.reduce((s, f) => s + f.views, 0);
  const totalRatings = funnels.reduce((s, f) => s + f.ratings, 0);
  const totalClicks = funnels.reduce((s, f) => s + f.googleClicks, 0);
  const avgConv = totalViews > 0 ? Math.round((totalClicks / totalViews) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" render={<a href="/api/reviews/export?kind=fleet&format=csv" />}>
          Export fleet CSV
        </Button>
        <Button variant="outline" size="sm" render={<a href="/api/reviews/export?kind=feedback&format=csv" />}>
          Export triaged feedback CSV
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Metric label="Total scans" value={String(totalViews)} />
        <Metric label="Ratings" value={String(totalRatings)} />
        <Metric label="Google clicks" value={String(totalClicks)} />
        <Metric label="Scan → Google" value={`${avgConv}%`} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Wilson-ranked location leaderboard</CardTitle>
          <CardDescription>Balances positive rating share with sample size across your locations.</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                <th className="py-2 pr-4">Location</th>
                <th className="py-2 pr-4">Ratings</th>
                <th className="py-2 pr-4">Average</th>
                <th className="py-2 pr-4">Wilson LB</th>
                <th className="py-2">Conversion</th>
              </tr>
            </thead>
            <tbody>
              {fleet.map((row) => (
                <tr key={row.locationId} className="border-b border-border/50">
                  <td className="py-2 pr-4 font-medium">{row.name}</td>
                  <td className="py-2 pr-4">{row.ratings}</td>
                  <td className="py-2 pr-4">{row.average ?? "—"}</td>
                  <td className="py-2 pr-4 font-mono text-xs">{row.wilsonScore}</td>
                  <td className="py-2">{row.conversionPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Feedback topics & triage queue</CardTitle>
          <CardDescription>Automatically categorized private feedback with suggested owner replies.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {Object.entries(byTopic).map(([topic, count]) => (
              <Badge key={topic} variant="secondary">
                {topic.replace("_", " ")}: {count}
              </Badge>
            ))}
          </div>

          {triaged.length === 0 ? (
            <p className="text-sm text-muted-foreground">No private feedback yet.</p>
          ) : (
            <div className="space-y-3">
              {triaged.slice(0, 15).map((item) => (
                <div key={item.feedback.id} className="rounded-xl border border-border p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant={item.urgency === "critical" ? "destructive" : "outline"}>{item.urgency}</Badge>
                      <span className="font-medium">{item.feedback.rating}★</span>
                      {item.topics.map((t) => (
                        <Badge key={t} variant="secondary">
                          {t}
                        </Badge>
                      ))}
                    </div>
                    {item.slaBreached && <Badge variant="destructive">SLA breached ({item.slaHours}h)</Badge>}
                  </div>
                  <p className="mt-2">{item.feedback.message}</p>
                  <p className="mt-2 rounded-lg bg-muted/50 p-2 text-xs text-muted-foreground">{item.suggestedReply}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";
import { getCurrentUser } from "@/lib/reviews/auth";
import { reviews } from "@/lib/reviews/store";
import { computeConversionFunnel, rankLocationsFleet } from "@/lib/reviews/analytics/cohort";
import { triageFeedbackInbox, type FeedbackTopic } from "@/lib/reviews/analytics/triage";
import { AnalyticsConsole } from "@/components/reviews/analytics-console";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function DashboardAnalyticsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const locations = await reviews.listLocations(user.id);
  const statsList = await Promise.all(locations.map((l) => reviews.stats(l.id)));

  const fleet = rankLocationsFleet(
    locations.map((location, idx) => ({ location, stats: statsList[idx]! })),
  );
  const funnels = locations.map((loc, idx) => ({
    name: loc.name,
    ...computeConversionFunnel(statsList[idx]!),
  }));

  const inboxResults = await Promise.all(
    locations.map(async (loc) => {
      const items = await reviews.listFeedback(loc.id);
      return triageFeedbackInbox(loc.name, items);
    }),
  );

  const byTopic: Record<FeedbackTopic, number> = {
    wait_time: 0,
    staff: 0,
    pricing: 0,
    quality: 0,
    cleanliness: 0,
    billing: 0,
    general: 0,
  };
  for (const res of inboxResults) {
    for (const k of Object.keys(byTopic) as FeedbackTopic[]) {
      byTopic[k] += res.byTopic[k];
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Fleet analytics & triage</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Conversion funnels, Wilson-ranked performance, and automated feedback categorization.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href="/dashboard" />}>
          <ArrowLeftIcon data-icon="inline-start" /> Locations
        </Button>
      </div>

      <AnalyticsConsole
        fleet={fleet}
        funnels={funnels}
        triaged={inboxResults.flatMap((r) => r.triaged)}
        byTopic={byTopic}
      />
    </div>
  );
}

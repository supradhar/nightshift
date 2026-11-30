import { NextResponse } from "next/server";
import { store } from "@/lib/engine/store";
import { reviews } from "@/lib/reviews/store";
import { nightshift } from "@/lib/nightshift/store";
import { formatPrometheusMetrics, observabilitySnapshot, recentLogs } from "@/lib/platform/observability";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const format = url.searchParams.get("format") ?? "prometheus";

  const [engineStats, reviewOverview, nsOverview] = await Promise.all([
    store.stats(),
    reviews.overview(),
    nightshift.overview(),
  ]);

  if (format === "json") {
    return NextResponse.json({
      observability: observabilitySnapshot(),
      engine: engineStats,
      reviews: reviewOverview,
      nightshift: nsOverview,
      recentLogs: recentLogs({ limit: 30 }),
    });
  }

  const text = formatPrometheusMetrics([
    { name: "flowforge_workflows_total", help: "Total configured workflows", value: engineStats.workflows },
    { name: "flowforge_workflows_enabled", help: "Enabled workflows", value: engineStats.enabled },
    { name: "flowforge_runs_total", help: "Total recorded workflow runs", value: engineStats.runs },
    { name: "tapreview_users_total", help: "Total TapReview/Nightshift accounts", value: reviewOverview.users },
    { name: "tapreview_locations_total", help: "Total TapReview locations", value: reviewOverview.locations },
    { name: "tapreview_ratings_total", help: "Total ratings recorded", value: reviewOverview.ratings },
    { name: "nightshift_companies_total", help: "Total Nightshift companies", value: nsOverview.companies },
    { name: "nightshift_tasks_total", help: "Total Nightshift agent tasks", value: nsOverview.tasks },
    { name: "nightshift_mrr_usd", help: "Nightshift MRR in USD", value: nsOverview.mrr },
  ]);

  return new NextResponse(text, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; version=0.0.4; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

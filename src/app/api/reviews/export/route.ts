import { NextResponse } from "next/server";
import { error, json } from "@/lib/api";
import { serializeCsv } from "@/lib/platform/csv";
import { getCurrentUser } from "@/lib/reviews/auth";
import { reviews } from "@/lib/reviews/store";
import { computeConversionFunnel, rankLocationsFleet } from "@/lib/reviews/analytics/cohort";
import { triageFeedbackInbox } from "@/lib/reviews/analytics/triage";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return error("Sign in required", 401);

  const url = new URL(request.url);
  const kind = url.searchParams.get("kind") ?? "fleet";
  const format = url.searchParams.get("format") ?? "json";

  const locations = await reviews.listLocations(user.id);
  const statsList = await Promise.all(locations.map((l) => reviews.stats(l.id)));

  if (kind === "feedback") {
    const allTriaged = await Promise.all(
      locations.map(async (loc) => {
        const fb = await reviews.listFeedback(loc.id);
        return triageFeedbackInbox(loc.name, fb).triaged.map((t) => ({
          location: loc.name,
          slug: loc.slug,
          rating: t.feedback.rating,
          urgency: t.urgency,
          topics: t.topics.join("|"),
          resolved: t.feedback.resolved,
          message: t.feedback.message,
          ts: t.feedback.ts,
        }));
      }),
    );
    const rows = allTriaged.flat();
    if (format === "csv") {
      const csv = serializeCsv(
        ["location", "slug", "rating", "urgency", "topics", "resolved", "message", "ts"],
        rows,
      );
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="tapreview-feedback.csv"',
        },
      });
    }
    return json({ feedback: rows });
  }

  const fleet = rankLocationsFleet(
    locations.map((location, idx) => ({ location, stats: statsList[idx]! })),
  );
  const funnels = locations.map((loc, idx) => ({
    locationId: loc.id,
    name: loc.name,
    ...computeConversionFunnel(statsList[idx]!),
  }));

  if (format === "csv") {
    const csv = serializeCsv(
      ["name", "slug", "ratings", "average", "wilsonScore", "conversionPct"],
      fleet,
    );
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="tapreview-fleet.csv"',
      },
    });
  }

  return json({ fleet, funnels });
}

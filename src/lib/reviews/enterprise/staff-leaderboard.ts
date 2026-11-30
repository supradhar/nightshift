import type { ReviewEvent } from "@/lib/reviews/types";

/**
 * Staff & channel attribution leaderboard for TapReview (`?src=staff_maya`, `?src=qr`, etc.).
 */

export interface AttributionRow {
  tag: string;
  displayName: string;
  isStaffTag: boolean;
  views: number;
  ratings: number;
  googleClicks: number;
  avgRating: number | null;
  conversionPct: number;
}

export function buildAttributionLeaderboard(events: ReviewEvent[]): AttributionRow[] {
  const map = new Map<
    string,
    { views: number; ratings: number; clicks: number; ratingSum: number }
  >();

  for (const ev of events) {
    const tag = (ev.src || "direct").trim().toLowerCase();
    const bucket = map.get(tag) ?? { views: 0, ratings: 0, clicks: 0, ratingSum: 0 };
    if (ev.type === "view") bucket.views += 1;
    else if (ev.type === "google_click") bucket.clicks += 1;
    else if (ev.type === "rating") {
      bucket.ratings += 1;
      bucket.ratingSum += ev.rating ?? 0;
    }
    map.set(tag, bucket);
  }

  return [...map.entries()]
    .map(([tag, b]) => {
      const isStaffTag = tag.startsWith("staff_") || tag.startsWith("rep_");
      const displayName = isStaffTag
        ? tag.replace(/^(?:staff_|rep_)/, "").replace(/_/g, " ")
        : tag;
      return {
        tag,
        displayName,
        isStaffTag,
        views: b.views,
        ratings: b.ratings,
        googleClicks: b.clicks,
        avgRating: b.ratings > 0 ? Number((b.ratingSum / b.ratings).toFixed(2)) : null,
        conversionPct: b.views > 0 ? Math.round((b.clicks / b.views) * 100) : 0,
      };
    })
    .sort((a, b) => b.googleClicks - a.googleClicks || b.views - a.views);
}

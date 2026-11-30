import { NextResponse } from "next/server";
import { error } from "@/lib/api";
import { reviews } from "@/lib/reviews/store";
import { renderReputationBadgeSvg } from "@/lib/reviews/enterprise/qr-svg";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const location = await reviews.getLocationBySlug(slug);
  if (!location) return error("Location not found", 404);

  const stats = await reviews.stats(location.id);
  const svg = renderReputationBadgeSvg({
    businessName: location.name,
    averageRating: stats.average,
    reviewCount: stats.ratings,
    accent: location.accent,
  });

  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

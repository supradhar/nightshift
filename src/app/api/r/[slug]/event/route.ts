import { reviews } from "@/lib/reviews/store";
import { error, json } from "@/lib/api";

type Ctx = { params: Promise<{ slug: string }> };

function cleanSrc(v: unknown): string {
  return typeof v === "string" && /^[a-z0-9_-]{1,20}$/i.test(v) ? v.toLowerCase() : "";
}

export async function POST(req: Request, ctx: Ctx) {
  const { slug } = await ctx.params;
  const loc = await reviews.getLocationBySlug(slug);
  if (!loc) return error("Not found", 404);

  const body = (await req.json().catch(() => ({}))) as { type?: unknown; rating?: unknown; src?: unknown };
  const src = cleanSrc(body.src);
  if (body.type === "rating") {
    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return error("rating must be 1–5");
    await reviews.recordEvent(loc.id, "rating", rating, src);
  } else if (body.type === "google_click") {
    await reviews.recordEvent(loc.id, "google_click", undefined, src);
  } else {
    return error("Unknown event type");
  }
  return json({ ok: true });
}

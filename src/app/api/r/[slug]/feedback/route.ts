import { reviews } from "@/lib/reviews/store";
import { PLAN_LIMITS } from "@/lib/reviews/types";
import { sendEmail } from "@/lib/engine/email";
import { error, json } from "@/lib/api";

type Ctx = { params: Promise<{ slug: string }> };

export async function POST(req: Request, ctx: Ctx) {
  const { slug } = await ctx.params;
  const loc = await reviews.getLocationBySlug(slug);
  if (!loc) return error("Not found", 404);

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const rating = Number(body.rating);
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 2000) : "";
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
  const contact = typeof body.contact === "string" ? body.contact.trim().slice(0, 120) : "";

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return error("rating must be 1–5");
  if (message.length < 3) return error("message is required");

  const fb = await reviews.addFeedback({ locationId: loc.id, rating, message, name, contact });

  const owner = await reviews.getUser(loc.userId);
  const alertTo = loc.notifyEmail || owner?.email;
  if (owner && PLAN_LIMITS[owner.plan].alerts && alertTo && rating <= 3) {
    // Best effort: a failed alert must never block the customer's submission.
    sendEmail({
      to: alertTo,
      subject: `${rating}-star feedback at ${loc.name}`,
      text: `A customer left ${rating}-star private feedback at ${loc.name}.\n\n"${message}"\n\nName: ${name || "not given"}\nContact: ${contact || "not given"}\n\nReply quickly — customers who get a fast, personal response often update their opinion.`,
    }).catch((err) => console.error("[tapreview] alert failed:", err));
  }

  return json({ ok: true, id: fb.id });
}

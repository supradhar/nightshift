import { error, handleError, json } from "@/lib/api";
import { v } from "@/lib/platform/validation";
import { getCurrentUser } from "@/lib/reviews/auth";
import { reviews } from "@/lib/reviews/store";
import { reviewCampaignStore } from "@/lib/reviews/analytics/campaigns";

export const dynamic = "force-dynamic";

const CreateCampaignSchema = v.object({
  locationId: v.string().trim().min(1),
  name: v.string().trim().min(2).max(80),
  channel: v.enumOf(["qr", "sms", "email", "receipt", "table_tent"]),
  sourceTag: v.string().trim().min(1).max(32),
  variantA: v.string().trim().min(4).max(160),
  variantB: v.string().trim().min(4).max(160),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return error("Sign in required", 401);
  const campaigns = await reviewCampaignStore.listForUser(user.id);
  return json({ campaigns });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return error("Sign in required", 401);

  try {
    const body = CreateCampaignSchema.parse(await request.json());
    const locs = await reviews.listLocations(user.id);
    if (!locs.some((l) => l.id === body.locationId)) {
      return error("Location not found", 404);
    }
    const campaign = await reviewCampaignStore.create({
      userId: user.id,
      locationId: body.locationId,
      name: body.name,
      channel: body.channel,
      sourceTag: body.sourceTag,
      variantA: body.variantA,
      variantB: body.variantB,
    });
    return json({ ok: true, campaign }, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}

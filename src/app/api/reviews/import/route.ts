import { error, handleError, json } from "@/lib/api";
import { v } from "@/lib/platform/validation";
import { getCurrentUser } from "@/lib/reviews/auth";
import { reviews } from "@/lib/reviews/store";
import { PLAN_LIMITS } from "@/lib/reviews/types";
import { parseLocationBatchCsv } from "@/lib/reviews/enterprise/qr-batch";

export const dynamic = "force-dynamic";

const ImportSchema = v.object({
  csvText: v.string().trim().min(5),
  dryRun: v.boolean().default(false),
});

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return error("Sign in required", 401);

  try {
    const body = ImportSchema.parse(await request.json());
    const parsed = parseLocationBatchCsv(body.csvText);
    const existing = await reviews.listLocations(user.id);
    const limit = PLAN_LIMITS[user.plan].locations;
    const remainingSlots = Math.max(0, limit - existing.length);

    if (body.dryRun) {
      return json({
        dryRun: true,
        validCount: parsed.valid.length,
        errorCount: parsed.errors.length,
        remainingSlots,
        errors: parsed.errors,
        preview: parsed.valid.slice(0, 10),
      });
    }

    const toCreate = parsed.valid.slice(0, remainingSlots);
    const created = [];
    for (const item of toCreate) {
      created.push(
        await reviews.createLocation({
          userId: user.id,
          name: item.name,
          googleReviewUrl: item.googleReviewUrl,
          tagline: item.tagline,
          notifyEmail: item.notifyEmail,
          accent: item.accent,
        }),
      );
    }

    return json({
      ok: true,
      createdCount: created.length,
      skippedForPlanLimit: Math.max(0, parsed.valid.length - toCreate.length),
      errors: parsed.errors,
      locations: created,
    });
  } catch (err) {
    return handleError(err);
  }
}

import { cookies } from "next/headers";
import { ADMIN_COOKIE, isAdminCookieValid } from "@/lib/admin-auth";
import { error, handleError, json } from "@/lib/api";
import { featureFlags } from "@/lib/platform/feature-flags";
import { v } from "@/lib/platform/validation";

export const dynamic = "force-dynamic";

const UpsertFlagSchema = v.object({
  key: v.string().trim().min(2).max(80),
  description: v.string().trim().max(240).optional(),
  enabled: v.boolean(),
  rolloutPct: v.number().coerce().min(0).max(100).optional(),
});

async function requireAdmin() {
  const jar = await cookies();
  return isAdminCookieValid(jar.get(ADMIN_COOKIE)?.value);
}

export async function GET() {
  if (!(await requireAdmin())) return error("Unauthorized", 401);
  const flags = await featureFlags.list();
  return json({ flags });
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) return error("Unauthorized", 401);
  try {
    const body = UpsertFlagSchema.parse(await request.json());
    const flag = await featureFlags.upsert(body);
    return json({ ok: true, flag });
  } catch (err) {
    return handleError(err);
  }
}

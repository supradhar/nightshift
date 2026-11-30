import { cookies } from "next/headers";
import { ADMIN_COOKIE, isAdminCookieValid } from "@/lib/admin-auth";
import { error, handleError, json } from "@/lib/api";
import { explainCron, nextCronRuns } from "@/lib/engine/advanced/cron";
import { dlqStore } from "@/lib/engine/advanced/replay";
import { observabilitySnapshot, recentLogs } from "@/lib/platform/observability";
import { RATE_POLICIES } from "@/lib/platform/rate-limit";
import { v } from "@/lib/platform/validation";

export const dynamic = "force-dynamic";

const CronInspectSchema = v.object({
  action: v.enumOf(["inspect_cron", "dlq_discard"]),
  cron: v.string().trim().optional(),
  dlqId: v.string().trim().optional(),
});

async function requireAdmin() {
  const jar = await cookies();
  return isAdminCookieValid(jar.get(ADMIN_COOKIE)?.value);
}

export async function GET() {
  if (!(await requireAdmin())) return error("Unauthorized", 401);
  const [dlq] = await Promise.all([dlqStore.list()]);
  return json({
    observability: observabilitySnapshot(),
    logs: recentLogs({ limit: 80 }),
    dlq,
    ratePolicies: Object.values(RATE_POLICIES),
  });
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) return error("Unauthorized", 401);
  try {
    const body = CronInspectSchema.parse(await request.json());
    if (body.action === "inspect_cron") {
      const expr = body.cron || "0 9 * * 1-5";
      return json({
        cron: expr,
        explanation: explainCron(expr),
        nextRunsUtc: nextCronRuns(expr, 5).map((d) => d.toISOString()),
      });
    }
    if (!body.dlqId) return error("Missing dlqId", 400);
    const updated = await dlqStore.markStatus(body.dlqId, "discarded");
    if (!updated) return error("DLQ item not found", 404);
    return json({ ok: true, item: updated });
  } catch (err) {
    return handleError(err);
  }
}

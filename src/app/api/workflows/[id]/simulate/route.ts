import { cookies } from "next/headers";
import { ADMIN_COOKIE, isAdminCookieValid } from "@/lib/admin-auth";
import { error, handleError, json } from "@/lib/api";
import { store } from "@/lib/engine/store";
import { explainCron, nextCronRuns } from "@/lib/engine/advanced/cron";
import { analyzeWorkflowDag } from "@/lib/engine/advanced/dag";
import { simulateWorkflow } from "@/lib/engine/advanced/replay";
import { v } from "@/lib/platform/validation";

export const dynamic = "force-dynamic";

const SimulateRequestSchema = v.object({
  payload: v.record(v.unknown()).optional(),
  mockResponses: v.record(v.unknown()).optional(),
});

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const cookieStore = await cookies();
  if (!(await isAdminCookieValid(cookieStore.get(ADMIN_COOKIE)?.value))) {
    return error("Unauthorized", 401);
  }

  const { id } = await params;
  const wf = await store.getWorkflow(id);
  if (!wf) return error("Workflow not found", 404);

  try {
    const raw = await request.json().catch(() => ({}));
    const body = SimulateRequestSchema.parse(raw);

    const dag = analyzeWorkflowDag(wf);
    const simulation = simulateWorkflow(wf, body.payload ?? {}, body.mockResponses ?? {});
    const schedule =
      wf.trigger.type === "schedule"
        ? {
            cron: wf.trigger.cron,
            explanation: explainCron(wf.trigger.cron),
            nextRunsUtc: nextCronRuns(wf.trigger.cron, 5).map((d) => d.toISOString()),
          }
        : null;

    return json({ dag, simulation, schedule });
  } catch (err) {
    return handleError(err);
  }
}

import { store } from "@/lib/engine/store";
import { parseWorkflowInput } from "@/lib/engine/validate";
import { schedule, unschedule } from "@/lib/engine/scheduler";
import { error, handleError, json } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const wf = await store.getWorkflow(id);
  return wf ? json(wf) : error("Workflow not found", 404);
}

export async function PUT(req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const input = parseWorkflowInput(await req.json());
    const wf = await store.updateWorkflow(id, input);
    if (!wf) return error("Workflow not found", 404);
    schedule(wf);
    return json(wf);
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const body = (await req.json()) as { enabled?: unknown };
    if (typeof body.enabled !== "boolean") return error("enabled must be a boolean");
    const wf = await store.updateWorkflow(id, { enabled: body.enabled });
    if (!wf) return error("Workflow not found", 404);
    schedule(wf);
    return json(wf);
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const ok = await store.deleteWorkflow(id);
  if (!ok) return error("Workflow not found", 404);
  unschedule(id);
  return json({ ok: true });
}

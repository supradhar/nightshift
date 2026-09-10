import { store } from "@/lib/engine/store";
import { executeWorkflow } from "@/lib/engine/executor";
import { error, handleError, json } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

/** Manual "Run now" from the UI. Optional JSON body becomes the run payload. */
export async function POST(req: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    const wf = await store.getWorkflow(id);
    if (!wf) return error("Workflow not found", 404);

    let input: Record<string, unknown> = {};
    const text = await req.text();
    if (text.trim()) {
      const parsed: unknown = JSON.parse(text);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return error("Test payload must be a JSON object");
      }
      input = parsed as Record<string, unknown>;
    }

    const run = await executeWorkflow(wf, { triggeredBy: "manual", input });
    return json(run);
  } catch (err) {
    return handleError(err);
  }
}

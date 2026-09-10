import { store } from "@/lib/engine/store";
import { executeWorkflow } from "@/lib/engine/executor";
import { error, json } from "@/lib/api";

type Ctx = { params: Promise<{ id: string }> };

async function readPayload(req: Request): Promise<Record<string, unknown>> {
  const contentType = req.headers.get("content-type") ?? "";
  const url = new URL(req.url);
  const query = Object.fromEntries(url.searchParams.entries());

  if (req.method === "GET") return query;

  if (contentType.includes("application/json")) {
    const body: unknown = await req.json().catch(() => ({}));
    const obj =
      body && typeof body === "object" && !Array.isArray(body)
        ? (body as Record<string, unknown>)
        : { body };
    return { ...query, ...obj };
  }
  if (
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data")
  ) {
    const form = await req.formData();
    const obj: Record<string, unknown> = {};
    form.forEach((v, k) => {
      obj[k] = typeof v === "string" ? v : v.name;
    });
    return { ...query, ...obj };
  }
  const text = await req.text();
  return { ...query, body: text };
}

/**
 * Public webhook endpoint: POST (or GET with query params) to run a workflow.
 * Any form tool, invoicing app or script can call this URL.
 */
async function handle(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const wf = await store.getWorkflow(id);
  if (!wf) return error("Workflow not found", 404);
  if (wf.trigger.type !== "webhook") return error("This workflow is not webhook-triggered", 400);
  if (!wf.enabled) return error("Workflow is paused", 409);

  const secret = process.env.WEBHOOK_SECRET;
  if (secret) {
    const provided =
      req.headers.get("x-webhook-secret") ?? new URL(req.url).searchParams.get("secret");
    if (provided !== secret) return error("Invalid webhook secret", 401);
  }

  const payload = await readPayload(req);
  const run = await executeWorkflow(wf, { triggeredBy: "webhook", input: payload });
  return json({ ok: run.status !== "failed", runId: run.id, status: run.status });
}

export { handle as GET, handle as POST };

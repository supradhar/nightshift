import { store } from "@/lib/engine/store";
import { json } from "@/lib/api";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const workflowId = url.searchParams.get("workflowId") ?? undefined;
  const limitParam = Number(url.searchParams.get("limit") ?? 100);
  const limit = Number.isFinite(limitParam) ? Math.min(Math.max(1, limitParam), 500) : 100;
  return json(await store.listRuns({ workflowId, limit }));
}

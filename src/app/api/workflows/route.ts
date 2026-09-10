import { store } from "@/lib/engine/store";
import { parseWorkflowInput } from "@/lib/engine/validate";
import { schedule } from "@/lib/engine/scheduler";
import { handleError, json } from "@/lib/api";

export async function GET() {
  return json(await store.listWorkflows());
}

export async function POST(req: Request) {
  try {
    const input = parseWorkflowInput(await req.json());
    const wf = await store.createWorkflow(input);
    schedule(wf);
    return json(wf, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}

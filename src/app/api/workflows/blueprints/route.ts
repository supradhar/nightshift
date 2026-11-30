import { cookies } from "next/headers";
import { ADMIN_COOKIE, isAdminCookieValid } from "@/lib/admin-auth";
import { error, handleError, json } from "@/lib/api";
import { store } from "@/lib/engine/store";
import { instantiateBlueprint, listAutomationBlueprints } from "@/lib/engine/advanced/templates-library";
import { v } from "@/lib/platform/validation";

export const dynamic = "force-dynamic";

const InstantiateSchema = v.object({
  blueprintId: v.string().trim().min(1),
  params: v.record(v.string()),
});

export async function GET() {
  const jar = await cookies();
  if (!(await isAdminCookieValid(jar.get(ADMIN_COOKIE)?.value))) {
    return error("Unauthorized", 401);
  }
  return json({
    blueprints: listAutomationBlueprints().map((bp) => ({
      id: bp.id,
      name: bp.name,
      category: bp.category,
      description: bp.description,
      params: bp.params,
    })),
  });
}

export async function POST(request: Request) {
  const jar = await cookies();
  if (!(await isAdminCookieValid(jar.get(ADMIN_COOKIE)?.value))) {
    return error("Unauthorized", 401);
  }

  try {
    const body = InstantiateSchema.parse(await request.json());
    const input = instantiateBlueprint(body.blueprintId, body.params);
    const workflow = await store.createWorkflow(input);
    return json({ ok: true, workflow }, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}

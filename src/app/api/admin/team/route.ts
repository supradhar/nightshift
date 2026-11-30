import { cookies } from "next/headers";
import { ADMIN_COOKIE, isAdminCookieValid } from "@/lib/admin-auth";
import { error, handleError, json } from "@/lib/api";
import { ADMIN_ROLES, adminTeamStore, listRolePermissions } from "@/lib/admin/rbac";
import { auditTrail } from "@/lib/nightshift/runtime/audit";
import { v } from "@/lib/platform/validation";

export const dynamic = "force-dynamic";

const UpsertOperatorSchema = v.object({
  email: v.string().trim().email(),
  name: v.string().trim().min(1).max(80),
  role: v.enumOf(ADMIN_ROLES),
});

const PatchOperatorSchema = v.object({
  id: v.string().trim().min(1),
  role: v.enumOf(ADMIN_ROLES).optional(),
  active: v.boolean().optional(),
});

async function requireAdmin() {
  const jar = await cookies();
  return isAdminCookieValid(jar.get(ADMIN_COOKIE)?.value);
}

export async function GET() {
  if (!(await requireAdmin())) return error("Unauthorized", 401);
  const operators = await adminTeamStore.list();
  const matrix = Object.fromEntries(ADMIN_ROLES.map((r) => [r, listRolePermissions(r)]));
  return json({ operators, matrix });
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) return error("Unauthorized", 401);
  try {
    const body = UpsertOperatorSchema.parse(await request.json());
    const operator = await adminTeamStore.upsertOperator(body);
    await auditTrail.append("admin", {
      actor: "admin",
      action: "team.operator_upsert",
      target: operator.email,
      meta: { role: operator.role },
    });
    return json({ ok: true, operator }, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}

export async function PATCH(request: Request) {
  if (!(await requireAdmin())) return error("Unauthorized", 401);
  try {
    const body = PatchOperatorSchema.parse(await request.json());
    let operator = null;
    if (body.role) operator = await adminTeamStore.setRole(body.id, body.role);
    if (body.active !== undefined) operator = await adminTeamStore.toggleActive(body.id, body.active);
    if (!operator) return error("Operator not found", 404);
    await auditTrail.append("admin", {
      actor: "admin",
      action: "team.operator_update",
      target: operator.email,
      meta: { role: operator.role, active: operator.active },
    });
    return json({ ok: true, operator });
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(request: Request) {
  if (!(await requireAdmin())) return error("Unauthorized", 401);
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!id) return error("Missing operator id", 400);
  const removed = await adminTeamStore.remove(id);
  if (!removed) return error("Operator not found", 404);
  await auditTrail.append("admin", {
    actor: "admin",
    action: "team.operator_remove",
    target: id,
  });
  return json({ ok: true });
}

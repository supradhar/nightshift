import { cookies } from "next/headers";
import { ADMIN_COOKIE, isAdminCookieValid } from "@/lib/admin-auth";
import { error, handleError, json } from "@/lib/api";
import { secretsVault } from "@/lib/engine/advanced/secrets-vault";
import { v } from "@/lib/platform/validation";

export const dynamic = "force-dynamic";

const SetSecretSchema = v.object({
  name: v.string().trim().min(2).max(50),
  value: v.string().trim().min(1).max(4000),
  description: v.string().trim().max(200).optional(),
});

async function requireAdmin() {
  const jar = await cookies();
  return isAdminCookieValid(jar.get(ADMIN_COOKIE)?.value);
}

export async function GET() {
  if (!(await requireAdmin())) return error("Unauthorized", 401);
  const secrets = await secretsVault.listMasked();
  return json({ secrets });
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) return error("Unauthorized", 401);
  try {
    const body = SetSecretSchema.parse(await request.json());
    const secret = await secretsVault.setSecret(body.name, body.value, body.description ?? "");
    return json({ ok: true, secret }, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(request: Request) {
  if (!(await requireAdmin())) return error("Unauthorized", 401);
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!id) return error("Missing secret id", 400);
  const removed = await secretsVault.deleteSecret(id);
  if (!removed) return error("Secret not found", 404);
  return json({ ok: true });
}

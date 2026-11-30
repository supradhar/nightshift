import { error, handleError, json } from "@/lib/api";
import { v } from "@/lib/platform/validation";
import { auditTrail } from "@/lib/nightshift/runtime/audit";
import { resolveRuntimeAccess } from "@/lib/nightshift/runtime/access";
import { API_KEY_SCOPES, companyApiKeys } from "@/lib/nightshift/runtime/api-keys";

export const dynamic = "force-dynamic";

const IssueKeySchema = v.object({
  name: v.string().trim().min(2).max(60),
  scopes: v.array(v.enumOf(API_KEY_SCOPES)).min(1),
  expiresInDays: v.number().coerce().int().positive().max(3650).optional(),
});

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const access = await resolveRuntimeAccess(request, slug, "admin");
  if (!access.company) return error("Company not found", 404);
  if (!access.authorized) return error(access.reason ?? "Unauthorized", 401);

  const keys = await companyApiKeys.list(slug);
  return json({
    keys: keys.map(({ keyHash: _omit, ...rest }) => {
      void _omit;
      return rest;
    }),
  });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const access = await resolveRuntimeAccess(request, slug, "admin");
  if (!access.company) return error("Company not found", 404);
  if (!access.authorized) return error(access.reason ?? "Unauthorized", 401);

  try {
    const body = IssueKeySchema.parse(await request.json());
    const issued = await companyApiKeys.issue(slug, body);
    await auditTrail.append(slug, {
      actor: access.actor,
      action: "apikey.issue",
      target: issued.record.prefix,
      meta: { scopes: issued.record.scopes },
    });
    return json(
      {
        ok: true,
        plaintextKey: issued.plaintextKey,
        key: {
          id: issued.record.id,
          name: issued.record.name,
          prefix: issued.record.prefix,
          scopes: issued.record.scopes,
          expiresAt: issued.record.expiresAt,
          createdAt: issued.record.createdAt,
        },
      },
      { status: 201 },
    );
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const access = await resolveRuntimeAccess(request, slug, "admin");
  if (!access.company) return error("Company not found", 404);
  if (!access.authorized) return error(access.reason ?? "Unauthorized", 401);

  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!id) return error("Missing key id", 400);
  const ok = await companyApiKeys.revoke(slug, id);
  if (!ok) return error("API key not found", 404);
  await auditTrail.append(slug, {
    actor: access.actor,
    action: "apikey.revoke",
    target: id,
  });
  return json({ ok: true });
}

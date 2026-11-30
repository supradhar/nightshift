import { error, handleError, json } from "@/lib/api";
import { v } from "@/lib/platform/validation";
import { maskSecret } from "@/lib/platform/crypto";
import { auditTrail } from "@/lib/nightshift/runtime/audit";
import { resolveRuntimeAccess } from "@/lib/nightshift/runtime/access";
import { companyWebhooks, WEBHOOK_EVENTS } from "@/lib/nightshift/runtime/webhooks";

export const dynamic = "force-dynamic";

const CreateSchema = v.object({
  action: v.enumOf(["create", "toggle", "ping"]).default("create"),
  url: v.string().trim().url().optional(),
  description: v.string().trim().max(160).optional(),
  events: v.array(v.enumOf(WEBHOOK_EVENTS)).optional(),
  webhookId: v.string().trim().optional(),
  enabled: v.boolean().optional(),
});

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const access = await resolveRuntimeAccess(request, slug, "webhooks");
  if (!access.company) return error("Company not found", 404);
  if (!access.authorized) return error(access.reason ?? "Unauthorized", 401);

  const data = await companyWebhooks.list(slug);
  return json({
    webhooks: data.webhooks.map((w) => ({
      ...w,
      secret: maskSecret(w.secret, 6, 4),
    })),
    deliveries: data.deliveries.slice(0, 50),
  });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const access = await resolveRuntimeAccess(request, slug, "webhooks");
  if (!access.company) return error("Company not found", 404);
  if (!access.authorized) return error(access.reason ?? "Unauthorized", 401);

  try {
    const body = CreateSchema.parse(await request.json());

    if (body.action === "ping") {
      const deliveries = await companyWebhooks.dispatch(slug, "test.ping", {
        pingedBy: access.actor,
        ts: new Date().toISOString(),
      });
      await auditTrail.append(slug, {
        actor: access.actor,
        action: "webhook.ping",
        target: `${deliveries.length} endpoints`,
      });
      return json({ ok: true, deliveries });
    }

    if (body.action === "toggle" && body.webhookId) {
      const updated = await companyWebhooks.toggle(slug, body.webhookId, body.enabled ?? true);
      if (!updated) return error("Webhook not found", 404);
      await auditTrail.append(slug, {
        actor: access.actor,
        action: "webhook.toggle",
        target: updated.id,
        meta: { enabled: updated.enabled },
      });
      return json({ ok: true, webhook: { ...updated, secret: maskSecret(updated.secret, 6, 4) } });
    }

    if (!body.url) return error("Webhook url is required", 400);
    const created = await companyWebhooks.create(slug, {
      url: body.url,
      description: body.description,
      events: body.events ?? ["record.created", "order.paid"],
    });
    await auditTrail.append(slug, {
      actor: access.actor,
      action: "webhook.create",
      target: created.id,
      meta: { url: created.url, events: created.events },
    });
    return json({ ok: true, webhook: created }, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const access = await resolveRuntimeAccess(request, slug, "webhooks");
  if (!access.company) return error("Company not found", 404);
  if (!access.authorized) return error(access.reason ?? "Unauthorized", 401);

  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!id) return error("Missing webhook id", 400);
  const removed = await companyWebhooks.remove(slug, id);
  if (!removed) return error("Webhook not found", 404);
  await auditTrail.append(slug, {
    actor: access.actor,
    action: "webhook.delete",
    target: id,
  });
  return json({ ok: true });
}

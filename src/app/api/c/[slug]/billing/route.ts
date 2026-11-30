import { error, handleError, json } from "@/lib/api";
import { v } from "@/lib/platform/validation";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { auditTrail } from "@/lib/nightshift/runtime/audit";
import { resolveRuntimeAccess } from "@/lib/nightshift/runtime/access";
import { billingPortal, summarizeProductBilling } from "@/lib/nightshift/runtime/billing-portal";

export const dynamic = "force-dynamic";

const ActionSchema = v.union(
  v.object({
    action: v.literal("create_promo"),
    code: v.string().trim().min(2).max(24),
    discountType: v.enumOf(["percent", "fixed_cents"]),
    value: v.number().coerce().positive().max(100_000),
    maxRedemptions: v.number().coerce().int().positive().optional(),
  }),
  v.object({
    action: v.literal("refund"),
    invoiceId: v.string().trim().min(1),
  }),
);

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const access = await resolveRuntimeAccess(request, slug, "billing");
  if (!access.company) return error("Company not found", 404);
  if (!access.authorized) return error(access.reason ?? "Unauthorized", 401);

  const product = await ensureProvisioned(access.company);
  const store = await billingPortal.load(slug);
  return json({
    summary: summarizeProductBilling(product, store.invoices),
    promos: store.promos,
    invoices: store.invoices,
  });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const access = await resolveRuntimeAccess(request, slug, "billing");
  if (!access.company) return error("Company not found", 404);
  if (!access.authorized) return error(access.reason ?? "Unauthorized", 401);

  try {
    const body = ActionSchema.parse(await request.json());
    if (body.action === "create_promo") {
      const promo = await billingPortal.createPromo(slug, {
        code: body.code,
        discountType: body.discountType,
        value: body.value,
        maxRedemptions: body.maxRedemptions,
      });
      await auditTrail.append(slug, {
        actor: access.actor,
        action: "billing.promo_create",
        target: promo.code,
      });
      return json({ ok: true, promo }, { status: 201 });
    }

    const refunded = await billingPortal.refundInvoice(slug, body.invoiceId);
    if (!refunded) return error("Invoice not found", 404);
    await auditTrail.append(slug, {
      actor: access.actor,
      action: "billing.invoice_refund",
      target: refunded.invoiceNumber,
    });
    return json({ ok: true, invoice: refunded });
  } catch (err) {
    return handleError(err);
  }
}

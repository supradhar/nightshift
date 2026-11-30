import { promises as fs } from "node:fs";
import path from "node:path";
import { dataDir } from "@/lib/json-db";
import { newId } from "@/lib/nightshift/ids";
import type { CompanyProduct, ProductOrder } from "@/lib/nightshift/product/types";

/**
 * Customer billing portal utilities: promo/coupon codes, invoice generation,
 * MRR & refund tracking, and printable receipt rendering.
 */

export interface PromoCode {
  id: string;
  code: string;
  discountType: "percent" | "fixed_cents";
  value: number;
  maxRedemptions?: number;
  redemptions: number;
  expiresAt?: string;
  active: boolean;
  createdAt: string;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  orderId?: string;
  customerEmail: string;
  customerName: string;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  promoCode?: string;
  status: "paid" | "refunded" | "void";
  issuedAt: string;
}

interface BillingPortalStore {
  promos: PromoCode[];
  invoices: InvoiceRecord[];
}

function filePath(slug: string): string {
  return path.join(dataDir(), "apps", slug, "runtime-billing.json");
}

async function readStore(slug: string): Promise<BillingPortalStore> {
  try {
    const raw = await fs.readFile(filePath(slug), "utf8");
    const parsed = JSON.parse(raw) as Partial<BillingPortalStore>;
    return {
      promos: parsed.promos ?? [],
      invoices: parsed.invoices ?? [],
    };
  } catch {
    return { promos: [], invoices: [] };
  }
}

async function writeStore(slug: string, data: BillingPortalStore): Promise<void> {
  const file = filePath(slug);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmp, file);
}

/** Validate and apply a promo code to an order subtotal in cents. */
export function applyPromoCode(
  subtotalCents: number,
  promo: PromoCode | undefined,
  nowMs = Date.now(),
): { valid: boolean; discountCents: number; totalCents: number; reason?: string } {
  const safeSubtotal = Math.max(0, Math.round(subtotalCents));
  if (!promo) {
    return { valid: false, discountCents: 0, totalCents: safeSubtotal, reason: "Promo code not found" };
  }
  if (!promo.active) {
    return { valid: false, discountCents: 0, totalCents: safeSubtotal, reason: "Promo code is inactive" };
  }
  if (promo.expiresAt && Date.parse(promo.expiresAt) < nowMs) {
    return { valid: false, discountCents: 0, totalCents: safeSubtotal, reason: "Promo code has expired" };
  }
  if (promo.maxRedemptions !== undefined && promo.redemptions >= promo.maxRedemptions) {
    return { valid: false, discountCents: 0, totalCents: safeSubtotal, reason: "Redemption limit reached" };
  }

  const discountCents =
    promo.discountType === "percent"
      ? Math.min(safeSubtotal, Math.round((safeSubtotal * Math.min(100, Math.max(0, promo.value))) / 100))
      : Math.min(safeSubtotal, Math.max(0, Math.round(promo.value)));

  return {
    valid: true,
    discountCents,
    totalCents: Math.max(0, safeSubtotal - discountCents),
  };
}

/** Compute customer billing metrics across product orders and portal invoices. */
export function summarizeProductBilling(product: CompanyProduct, invoices: InvoiceRecord[]) {
  const paidOrders = product.orders.filter((o) => o.status === "paid" || o.status === "mock_paid");
  const grossCents = paidOrders.reduce((s, o) => s + o.amountCents, 0);
  const refundedCents = invoices
    .filter((inv) => inv.status === "refunded")
    .reduce((s, inv) => s + inv.totalCents, 0);
  const netCents = Math.max(0, grossCents - refundedCents);
  const uniqueCustomers = new Set(paidOrders.map((o) => o.email.toLowerCase())).size;
  const arpuCents = uniqueCustomers > 0 ? Math.round(netCents / uniqueCustomers) : 0;

  return {
    paidOrders: paidOrders.length,
    uniqueCustomers,
    grossCents,
    refundedCents,
    netCents,
    arpuCents,
  };
}

/** Render a clean plain-text / Markdown receipt for an invoice or product order. */
export function renderInvoiceMarkdown(companyName: string, inv: InvoiceRecord): string {
  const fmt = (cents: number) => `$${(cents / 100).toFixed(2)}`;
  return [
    `# Receipt ${inv.invoiceNumber}`,
    "",
    `- **Merchant:** ${companyName}`,
    `- **Customer:** ${inv.customerName || inv.customerEmail} (${inv.customerEmail})`,
    `- **Issued:** ${inv.issuedAt.slice(0, 10)}`,
    `- **Status:** ${inv.status.toUpperCase()}`,
    "",
    "| Line item | Amount |",
    "| --- | ---: |",
    `| Subscription subtotal | ${fmt(inv.subtotalCents)} |`,
    inv.discountCents > 0
      ? `| Promo (${inv.promoCode ?? "discount"}) | -${fmt(inv.discountCents)} |`
      : null,
    `| **Total** | **${fmt(inv.totalCents)}** |`,
  ]
    .filter(Boolean)
    .join("\n");
}

export const billingPortal = {
  async load(slug: string): Promise<BillingPortalStore> {
    return readStore(slug);
  },

  async createPromo(
    slug: string,
    input: { code: string; discountType: "percent" | "fixed_cents"; value: number; maxRedemptions?: number; expiresAt?: string },
  ): Promise<PromoCode> {
    const store = await readStore(slug);
    const normalized = input.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    if (!normalized) throw new Error("Promo code must contain alphanumeric characters");
    if (store.promos.some((p) => p.code === normalized)) {
      throw new Error(`Promo code ${normalized} already exists`);
    }
    const promo: PromoCode = {
      id: newId("prm"),
      code: normalized,
      discountType: input.discountType,
      value: Math.max(1, Math.round(input.value)),
      maxRedemptions: input.maxRedemptions,
      redemptions: 0,
      expiresAt: input.expiresAt,
      active: true,
      createdAt: new Date().toISOString(),
    };
    store.promos.unshift(promo);
    await writeStore(slug, store);
    return promo;
  },

  async issueInvoiceFromOrder(
    slug: string,
    order: ProductOrder,
    promoCode?: string,
  ): Promise<InvoiceRecord> {
    const store = await readStore(slug);
    const existing = store.invoices.find((i) => i.orderId === order.id);
    if (existing) return existing;

    let discountCents = 0;
    let totalCents = order.amountCents;
    let appliedCode: string | undefined;

    if (promoCode) {
      const promo = store.promos.find((p) => p.code === promoCode.trim().toUpperCase());
      const res = applyPromoCode(order.amountCents, promo);
      if (res.valid && promo) {
        discountCents = res.discountCents;
        totalCents = res.totalCents;
        appliedCode = promo.code;
        promo.redemptions += 1;
      }
    }

    const seq = store.invoices.length + 1;
    const year = new Date().getUTCFullYear();
    const inv: InvoiceRecord = {
      id: newId("inv"),
      invoiceNumber: `INV-${year}-${String(seq).padStart(4, "0")}`,
      orderId: order.id,
      customerEmail: order.email,
      customerName: order.name,
      subtotalCents: order.amountCents,
      discountCents,
      totalCents,
      promoCode: appliedCode,
      status: "paid",
      issuedAt: order.paidAt ?? order.createdAt,
    };
    store.invoices.unshift(inv);
    await writeStore(slug, store);
    return inv;
  },

  async refundInvoice(slug: string, invoiceId: string): Promise<InvoiceRecord | null> {
    const store = await readStore(slug);
    const inv = store.invoices.find((i) => i.id === invoiceId);
    if (!inv) return null;
    inv.status = "refunded";
    await writeStore(slug, store);
    return inv;
  },
};

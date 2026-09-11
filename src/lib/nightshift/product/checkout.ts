import { getBaseUrl } from "@/lib/base-url";
import { stripeSecretConfigured } from "@/lib/nightshift/billing";
import { nightshift } from "@/lib/nightshift/store";
import { newId } from "@/lib/nightshift/ids";
import { hashPassword } from "@/lib/reviews/auth";
import { createPendingOrder, markOrderPaid, productStore } from "./store";
import type { Company } from "@/lib/nightshift/types";
import type { CompanyProduct } from "./types";

export function productPaymentsMode(): "stripe" | "mock" {
  return stripeSecretConfigured() ? "stripe" : "mock";
}

async function recordLedger(companyId: string, email: string, amountCents: number) {
  const dollars = amountCents / 100;
  await nightshift.mutateCompany(companyId, (c) => {
    const dup = c.ledger.some((e) => e.kind === "revenue" && e.label.includes(email) && Math.abs(e.amount - dollars) < 0.001);
    if (dup) return;
    c.ledger.push({
      id: newId(),
      date: new Date().toISOString().slice(0, 10),
      kind: "revenue",
      label: `Checkout · ${email}`,
      amount: dollars,
    });
    if (c.status !== "live") c.status = "live";
  });
}

export async function fulfillPaidOrder(company: Company, orderId: string, status: "mock_paid" | "paid", stripeSessionId?: string) {
  const result = await markOrderPaid(company.slug, orderId, status, stripeSessionId);
  if (!result) return { error: "Order not found." } as const;
  if (!result.already) await recordLedger(company.id, result.order.email, result.order.amountCents);
  return result;
}

export async function startCheckout(
  company: Company,
  product: CompanyProduct,
  input: { email: string; name?: string; password?: string },
): Promise<{ url: string } | { error: string }> {
  const order = await createPendingOrder(company.slug, {
    email: input.email,
    name: input.name,
    amountCents: product.plan.priceCents,
  });
  if ("error" in order) return order;

  if (productPaymentsMode() === "mock") {
    const paid = await fulfillPaidOrder(company, order.id, "mock_paid");
    if ("error" in paid) return paid;
    if (input.password && input.password.trim().length >= 8) {
      await productStore.update(company.slug, (p) => {
        const customer = p.customers.find((c) => c.email === order.email);
        if (customer && !customer.passwordHash) customer.passwordHash = hashPassword(input.password!);
      });
    }
    return { url: `/c/${company.slug}/success?order=${order.id}` };
  }

  const secret = process.env.STRIPE_SECRET_KEY!;
  const base = (await getBaseUrl()).replace(/\/$/, "");
  const body = new URLSearchParams();
  body.set("mode", "subscription");
  body.set("success_url", `${base}/c/${company.slug}/success?order=${order.id}&session_id={CHECKOUT_SESSION_ID}`);
  body.set("cancel_url", `${base}/c/${company.slug}/checkout?canceled=1`);
  body.set("customer_email", order.email);
  body.set("metadata[kind]", "company_product");
  body.set("metadata[slug]", company.slug);
  body.set("metadata[orderId]", order.id);
  body.set("subscription_data[metadata][kind]", "company_product");
  body.set("subscription_data[metadata][slug]", company.slug);
  body.set("line_items[0][quantity]", "1");
  body.set("line_items[0][price_data][currency]", "usd");
  body.set("line_items[0][price_data][unit_amount]", String(product.plan.priceCents));
  body.set("line_items[0][price_data][recurring][interval]", "month");
  body.set("line_items[0][price_data][product_data][name]", `${company.name} ${product.plan.name}`);
  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      authorization: `Bearer ${secret}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body,
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) return { error: `Stripe checkout failed (${res.status}).` };
  const data = (await res.json()) as { url?: string; id?: string };
  if (!data.url) return { error: "Stripe did not return a checkout URL." };
  if (data.id) {
    await productStore.update(company.slug, (p) => {
      const o = p.orders.find((x) => x.id === order.id);
      if (o) o.stripeSessionId = data.id;
    });
  }
  return { url: data.url };
}

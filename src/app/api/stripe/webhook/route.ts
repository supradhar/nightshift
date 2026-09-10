import { reviews } from "@/lib/reviews/store";
import { verifyStripeSignature } from "@/lib/reviews/billing";
import { error, json } from "@/lib/api";
import { nightshift } from "@/lib/nightshift/store";
import { tierFromAmountCents } from "@/lib/nightshift/tiers";
import { tierKeyFromStripe } from "@/lib/nightshift/billing";

interface StripeEvent {
  type: string;
  data: {
    object: {
      id?: string;
      client_reference_id?: string | null;
      customer?: string | null;
      subscription?: string | null;
      status?: string;
      customer_email?: string | null;
      customer_details?: { email?: string | null } | null;
      amount_total?: number | null;
      metadata?: { tier?: string; kind?: string; slug?: string; orderId?: string } | null;
    };
  };
}

/**
 * Stripe → plan sync. Point a webhook at this URL with events
 * checkout.session.completed, customer.subscription.deleted, customer.subscription.updated.
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return error("Stripe webhook secret is not configured", 503);

  const raw = await req.text();
  if (!verifyStripeSignature(raw, req.headers.get("stripe-signature"), secret)) {
    return error("Invalid signature", 400);
  }

  const event = JSON.parse(raw) as StripeEvent;
  const obj = event.data.object;

  switch (event.type) {
    case "checkout.session.completed": {
      if (obj.metadata?.kind === "company_product" && obj.metadata.slug && obj.metadata.orderId) {
        const { fulfillPaidOrder } = await import("@/lib/nightshift/product/checkout");
        const company = await nightshift.getCompanyBySlug(obj.metadata.slug);
        if (company) await fulfillPaidOrder(company, obj.metadata.orderId, "paid", obj.id);
        break;
      }
      let user = obj.client_reference_id ? await reviews.getUser(obj.client_reference_id) : undefined;
      const email = obj.customer_details?.email ?? obj.customer_email ?? undefined;
      if (!user && email) user = await reviews.findUserByEmail(email);
      if (!user) {
        console.warn("[tapreview] checkout completed for unknown user", { ref: obj.client_reference_id, email });
        break;
      }
      const tierKey = tierKeyFromStripe(obj) ?? tierFromAmountCents(obj.amount_total)?.key;
      if (tierKey && tierKey !== "free") {
        await nightshift.setTier(user.id, tierKey, {
          stripeCustomerId: obj.customer ?? undefined,
          stripeSubscriptionId: obj.subscription ?? undefined,
        });
        break;
      }
      await reviews.updateUser(user.id, {
        plan: "pro",
        stripeCustomerId: obj.customer ?? user.stripeCustomerId,
        stripeSubscriptionId: obj.subscription ?? user.stripeSubscriptionId,
      });
      break;
    }
    case "customer.subscription.deleted": {
      const sub = await nightshift.findSubscriptionByStripe(obj.id, obj.customer);
      if (sub) {
        await nightshift.setTier(sub.userId, "free", { stripeSubscriptionId: undefined });
        break;
      }
      const user =
        (obj.id && (await reviews.findUserByStripeSubscription(obj.id))) ||
        (obj.customer && (await reviews.findUserByStripeCustomer(obj.customer)));
      if (user) await reviews.updateUser(user.id, { plan: "free", stripeSubscriptionId: undefined });
      break;
    }
    case "customer.subscription.updated": {
      const sub = await nightshift.findSubscriptionByStripe(obj.id, obj.customer);
      if (sub) {
        if (obj.status && !["active", "trialing", "past_due"].includes(obj.status)) {
          await nightshift.setTier(sub.userId, "free");
        }
        break;
      }
      const user =
        (obj.id && (await reviews.findUserByStripeSubscription(obj.id))) ||
        (obj.customer && (await reviews.findUserByStripeCustomer(obj.customer)));
      if (user && obj.status) {
        const active = ["active", "trialing", "past_due"].includes(obj.status);
        await reviews.updateUser(user.id, { plan: active ? "pro" : "free" });
      }
      break;
    }
    default:
      break;
  }

  return json({ received: true });
}

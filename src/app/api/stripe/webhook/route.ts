import { reviews } from "@/lib/reviews/store";
import { verifyStripeSignature } from "@/lib/reviews/billing";
import { error, json } from "@/lib/api";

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
      let user = obj.client_reference_id ? await reviews.getUser(obj.client_reference_id) : undefined;
      const email = obj.customer_details?.email ?? obj.customer_email ?? undefined;
      if (!user && email) user = await reviews.findUserByEmail(email);
      if (!user) {
        console.warn("[tapreview] checkout completed for unknown user", { ref: obj.client_reference_id, email });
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
      const user =
        (obj.id && (await reviews.findUserByStripeSubscription(obj.id))) ||
        (obj.customer && (await reviews.findUserByStripeCustomer(obj.customer)));
      if (user) await reviews.updateUser(user.id, { plan: "free", stripeSubscriptionId: undefined });
      break;
    }
    case "customer.subscription.updated": {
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

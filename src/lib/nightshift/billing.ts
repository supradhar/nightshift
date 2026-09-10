import type { User } from "@/lib/reviews/types";
import { getBaseUrl } from "@/lib/base-url";
import { TIERS, unlimitedForEveryone, type Tier } from "./tiers";
import type { TierKey } from "./types";

export function tierCheckoutUrl(tier: Tier, user: User): string | null {
  const link = tier.linkEnv ? process.env[tier.linkEnv] : undefined;
  if (!link) return null;
  try {
    const url = new URL(link);
    url.searchParams.set("client_reference_id", user.id);
    url.searchParams.set("prefilled_email", user.email);
    return url.toString();
  } catch {
    return null;
  }
}

export function stripeSecretConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

export function anyTierConfigured(): boolean {
  return stripeSecretConfigured() || TIERS.some((t) => t.linkEnv && process.env[t.linkEnv]);
}

/** Instant plan switch when Stripe is not connected (self-hosted / testing). */
export function selfCheckoutEnabled(): boolean {
  const v = (process.env.NIGHTSHIFT_SELF_CHECKOUT ?? "").trim().toLowerCase();
  if (v === "0" || v === "false" || v === "no") return false;
  if (v === "1" || v === "true" || v === "yes") return true;
  return unlimitedForEveryone() || !anyTierConfigured();
}

export async function createStripeCheckoutSession(user: User, tier: Tier): Promise<string> {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) throw new Error("Stripe is not configured");
  if (!tier.price) throw new Error("Cannot check out the free plan");
  const base = (await getBaseUrl()).replace(/\/$/, "");
  const body = new URLSearchParams();
  body.set("mode", "subscription");
  body.set("client_reference_id", user.id);
  body.set("customer_email", user.email);
  body.set("success_url", `${base}/nightshift/dashboard/billing?paid=1`);
  body.set("cancel_url", `${base}/nightshift/dashboard/billing?canceled=1`);
  body.set("metadata[tier]", tier.key);
  body.set("subscription_data[metadata][tier]", tier.key);
  body.set("line_items[0][quantity]", "1");
  body.set("line_items[0][price_data][currency]", "usd");
  body.set("line_items[0][price_data][unit_amount]", String(tier.price * 100));
  body.set("line_items[0][price_data][recurring][interval]", "month");
  body.set("line_items[0][price_data][product_data][name]", `Nightshift ${tier.name}`);
  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      authorization: `Bearer ${secret}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body,
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`Stripe checkout ${res.status}: ${(await res.text()).slice(0, 240)}`);
  const data = (await res.json()) as { url?: string };
  if (!data.url) throw new Error("Stripe did not return a checkout URL");
  return data.url;
}

export function tierKeyFromStripe(obj: { amount_total?: number | null; metadata?: { tier?: string } | null }): TierKey | undefined {
  const fromMeta = obj.metadata?.tier;
  if (fromMeta && TIERS.some((t) => t.key === fromMeta)) return fromMeta as TierKey;
  const fromAmount = TIERS.find((t) => t.price > 0 && t.price * 100 === (obj.amount_total ?? 0));
  return fromAmount?.key;
}

import { createHmac, timingSafeEqual } from "node:crypto";
import type { User } from "./types";

export function paymentsConfigured(): boolean {
  return Boolean(process.env.STRIPE_PAYMENT_LINK);
}

/** Stripe Payment Link with the user pre-attached so the webhook can map the purchase back. */
export function checkoutUrl(user: User): string | null {
  const link = process.env.STRIPE_PAYMENT_LINK;
  if (!link) return null;
  const url = new URL(link);
  url.searchParams.set("client_reference_id", user.id);
  url.searchParams.set("prefilled_email", user.email);
  return url.toString();
}

export function customerPortalUrl(): string | null {
  return process.env.STRIPE_CUSTOMER_PORTAL_LINK ?? null;
}

/**
 * Verifies a Stripe-Signature header without the Stripe SDK.
 * Scheme: header "t=<ts>,v1=<hex>", signed payload "<ts>.<raw body>", HMAC-SHA256 with the endpoint secret.
 */
export function verifyStripeSignature(rawBody: string, header: string | null, secret: string, toleranceSec = 300): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(
    header.split(",").map((kv) => {
      const idx = kv.indexOf("=");
      return [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()];
    }),
  ) as Record<string, string>;
  const ts = Number(parts.t);
  const sigs = header
    .split(",")
    .filter((kv) => kv.trim().startsWith("v1="))
    .map((kv) => kv.trim().slice(3));
  if (!Number.isFinite(ts) || sigs.length === 0) return false;
  if (Math.abs(Date.now() / 1000 - ts) > toleranceSec) return false;

  const expected = createHmac("sha256", secret).update(`${ts}.${rawBody}`).digest();
  return sigs.some((sig) => {
    const candidate = Buffer.from(sig, "hex");
    return candidate.length === expected.length && timingSafeEqual(candidate, expected);
  });
}

import type { User } from "@/lib/reviews/types";
import { TIERS, type Tier } from "./tiers";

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

export function anyTierConfigured(): boolean {
  return TIERS.some((t) => t.linkEnv && process.env[t.linkEnv]);
}

import type { TierKey } from "./types";

export interface Tier {
  key: TierKey;
  name: string;
  /** USD per month. */
  price: number;
  companies: number;
  credits: number;
  ads: boolean;
  blurb: string;
  /** Env var holding the Stripe Payment Link for this tier. */
  linkEnv?: string;
}

export const TIERS: Tier[] = [
  {
    key: "free",
    name: "Trial",
    price: 0,
    companies: 1,
    credits: 10,
    ads: false,
    blurb: "Enough for one company and a few cycles of agent work. No card needed.",
  },
  {
    key: "standard",
    name: "Standard",
    price: 20,
    companies: 1,
    credits: 20,
    ads: false,
    blurb: "One company, agents run around the clock.",
    linkEnv: "STRIPE_LINK_STANDARD",
  },
  {
    key: "pro",
    name: "Pro",
    price: 50,
    companies: 3,
    credits: 50,
    ads: true,
    blurb: "Three companies plus the ad manager.",
    linkEnv: "STRIPE_LINK_PRO",
  },
  {
    key: "max",
    name: "Max",
    price: 200,
    companies: 10,
    credits: 200,
    ads: true,
    blurb: "A portfolio of ten companies.",
    linkEnv: "STRIPE_LINK_MAX",
  },
  {
    key: "max2",
    name: "Max 2",
    price: 500,
    companies: 25,
    credits: 500,
    ads: true,
    blurb: "For studios and holding companies.",
    linkEnv: "STRIPE_LINK_MAX2",
  },
  {
    key: "max3",
    name: "Max 3",
    price: 1000,
    companies: 100,
    credits: 1000,
    ads: true,
    blurb: "Run everything you can think of.",
    linkEnv: "STRIPE_LINK_MAX3",
  },
];

export const TIER_BY_KEY = Object.fromEntries(TIERS.map((t) => [t.key, t])) as Record<TierKey, Tier>;

export function tierFromAmountCents(amount: number | null | undefined): Tier | undefined {
  if (!amount) return undefined;
  return TIERS.find((t) => t.price > 0 && t.price * 100 === amount);
}

/** When true, every account has unlimited companies, credits, and the Ad Manager. */
export function unlimitedForEveryone(): boolean {
  const v = (process.env.NIGHTSHIFT_UNLIMITED ?? "").trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes";
}

/** Owner accounts listed in NIGHTSHIFT_OWNER_EMAILS get unlimited companies and credits. */
export function isOwnerEmail(email: string): boolean {
  const list = (process.env.NIGHTSHIFT_OWNER_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}

export function isUnlimitedAccount(email: string): boolean {
  return unlimitedForEveryone() || isOwnerEmail(email);
}

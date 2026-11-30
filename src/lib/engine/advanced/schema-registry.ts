import { v, type Validator } from "@/lib/platform/validation";

/**
 * Typed inbound trigger schema registry and sample payload catalog for FlowForge webhooks.
 */

export interface TriggerContract<T = unknown> {
  id: string;
  name: string;
  description: string;
  schema: Validator<T>;
  samplePayload: Record<string, unknown>;
}

export const TRIGGER_CONTRACTS: TriggerContract[] = [
  {
    id: "tapreview.feedback",
    name: "TapReview Low-Rating Feedback",
    description: "Emitted when a customer submits private 1–3 star feedback.",
    schema: v.object({
      location: v.string().trim().min(1),
      rating: v.number().coerce().int().min(1).max(5),
      message: v.string().trim().min(1),
      name: v.string().optional(),
      contact: v.string().optional(),
    }),
    samplePayload: {
      location: "Downtown Cafe",
      rating: 2,
      message: "Long wait at the counter this morning.",
      name: "Jordan",
      contact: "jordan@example.com",
    },
  },
  {
    id: "nightshift.waitlist",
    name: "Nightshift Waitlist Signup",
    description: "Triggered when a prospect joins /c/<slug> waitlist.",
    schema: v.object({
      slug: v.string().trim().min(1),
      email: v.string().trim().email(),
      name: v.string().optional(),
      source: v.string().optional(),
    }),
    samplePayload: {
      slug: "acme-ops",
      email: "buyer@company.com",
      name: "Sam Patel",
      source: "landing",
    },
  },
  {
    id: "stripe.checkout",
    name: "Stripe Checkout Completed",
    description: "Normalized Stripe payment confirmation event.",
    schema: v.object({
      type: v.string().trim().min(1),
      email: v.string().trim().email(),
      amountCents: v.number().coerce().nonNegative(),
      currency: v.string().default("usd"),
    }),
    samplePayload: {
      type: "checkout.session.completed",
      email: "customer@acme.com",
      amountCents: 4900,
      currency: "usd",
    },
  },
];

export function validateTriggerPayload(contractId: string, payload: unknown) {
  const contract = TRIGGER_CONTRACTS.find((c) => c.id === contractId);
  if (!contract) {
    return { found: false as const, ok: false as const, error: `Unknown trigger contract "${contractId}"` };
  }
  const parsed = contract.schema.safeParse(payload);
  if (!parsed.ok) {
    return { found: true as const, ok: false as const, issues: parsed.issues };
  }
  return { found: true as const, ok: true as const, data: parsed.data };
}

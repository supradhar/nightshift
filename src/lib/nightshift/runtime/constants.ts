export const WEBHOOK_EVENTS = [
  "record.created",
  "record.updated",
  "record.deleted",
  "waitlist.joined",
  "order.paid",
  "form.submitted",
  "deal.stage_changed",
  "test.ping",
] as const;

export type WebhookEventType = (typeof WEBHOOK_EVENTS)[number];

export const API_KEY_SCOPES = ["read", "write", "webhooks", "billing", "admin"] as const;
export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

export const DEAL_STAGES = [
  "lead",
  "qualified",
  "proposal",
  "negotiation",
  "won",
  "lost",
] as const;

export type DealStage = (typeof DEAL_STAGES)[number];

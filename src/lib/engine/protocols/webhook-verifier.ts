import crypto from "node:crypto";
import { timingSafeEqualText, verifyWebhookSignature } from "@/lib/platform/crypto";

/**
 * Multi-provider inbound webhook signature verifier supporting Stripe, GitHub,
 * Slack, Shopify, and Nightshift native signatures.
 */

export type WebhookProvider = "stripe" | "github" | "slack" | "shopify" | "nightshift";

export interface InboundWebhookCheck {
  valid: boolean;
  provider: WebhookProvider;
  reason?: string;
}

export function verifyGitHubWebhook(rawBody: string, signatureHeader: string | null | undefined, secret: string): InboundWebhookCheck {
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) {
    return { valid: false, provider: "github", reason: "Missing sha256= signature" };
  }
  const expected = `sha256=${crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex")}`;
  const valid = timingSafeEqualText(signatureHeader.trim(), expected);
  return { valid, provider: "github", reason: valid ? undefined : "GitHub HMAC mismatch" };
}

export function verifySlackWebhook(
  rawBody: string,
  signatureHeader: string | null | undefined,
  timestampHeader: string | null | undefined,
  secret: string,
  toleranceSec = 300,
  nowSec = Math.floor(Date.now() / 1000),
): InboundWebhookCheck {
  if (!signatureHeader || !timestampHeader) {
    return { valid: false, provider: "slack", reason: "Missing Slack signature or timestamp headers" };
  }
  const ts = Number(timestampHeader);
  if (!Number.isFinite(ts) || Math.abs(nowSec - ts) > toleranceSec) {
    return { valid: false, provider: "slack", reason: "Slack timestamp outside replay window" };
  }
  const baseString = `v0:${ts}:${rawBody}`;
  const expected = `v0=${crypto.createHmac("sha256", secret).update(baseString, "utf8").digest("hex")}`;
  const valid = timingSafeEqualText(signatureHeader.trim(), expected);
  return { valid, provider: "slack", reason: valid ? undefined : "Slack signature mismatch" };
}

export function verifyShopifyWebhook(rawBody: string, hmacHeader: string | null | undefined, secret: string): InboundWebhookCheck {
  if (!hmacHeader) {
    return { valid: false, provider: "shopify", reason: "Missing X-Shopify-Hmac-Sha256 header" };
  }
  const expected = crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("base64");
  const valid = timingSafeEqualText(hmacHeader.trim(), expected);
  return { valid, provider: "shopify", reason: valid ? undefined : "Shopify HMAC mismatch" };
}

export function verifyProviderWebhook(input: {
  provider: WebhookProvider;
  rawBody: string;
  headers: Headers;
  secret: string;
  nowSec?: number;
}): InboundWebhookCheck {
  const { provider, rawBody, headers, secret, nowSec } = input;
  switch (provider) {
    case "github":
      return verifyGitHubWebhook(rawBody, headers.get("x-hub-signature-256"), secret);
    case "slack":
      return verifySlackWebhook(
        rawBody,
        headers.get("x-slack-signature"),
        headers.get("x-slack-request-timestamp"),
        secret,
        300,
        nowSec,
      );
    case "shopify":
      return verifyShopifyWebhook(rawBody, headers.get("x-shopify-hmac-sha256"), secret);
    case "stripe": {
      const res = verifyWebhookSignature(rawBody, headers.get("stripe-signature"), secret, 300, nowSec);
      return { valid: res.valid, provider: "stripe", reason: res.reason };
    }
    case "nightshift": {
      const res = verifyWebhookSignature(rawBody, headers.get("x-nightshift-signature"), secret, 300, nowSec);
      return { valid: res.valid, provider: "nightshift", reason: res.reason };
    }
  }
}

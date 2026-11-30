import { createJsonDb } from "@/lib/json-db";
import { signWebhookPayload, verifyWebhookSignature } from "./crypto";

/**
 * Idempotency key deduplication store with TTL expiration and
 * signed webhook replay helpers.
 */

interface IdempotencyRecord {
  key: string;
  scope: string;
  statusCode: number;
  responseJson: string;
  expiresAtMs: number;
}

interface IdempotencyStoreShape {
  records: IdempotencyRecord[];
}

const idempDb = createJsonDb<IdempotencyStoreShape>("idempotency-keys.json", () => ({ records: [] }));

export const idempotencyStore = {
  async lookup(
    scope: string,
    key: string,
    nowMs = Date.now(),
  ): Promise<{ hit: true; statusCode: number; body: unknown } | { hit: false }> {
    const cleanKey = key.trim();
    if (!cleanKey) return { hit: false };
    const d = await idempDb.read();
    const rec = d.records.find(
      (r) => r.scope === scope && r.key === cleanKey && r.expiresAtMs > nowMs,
    );
    if (!rec) return { hit: false };
    try {
      return { hit: true, statusCode: rec.statusCode, body: JSON.parse(rec.responseJson) };
    } catch {
      return { hit: false };
    }
  },

  async save(
    scope: string,
    key: string,
    statusCode: number,
    body: unknown,
    ttlMs = 24 * 60 * 60_000,
    nowMs = Date.now(),
  ): Promise<void> {
    const cleanKey = key.trim();
    if (!cleanKey) return;
    await idempDb.update((d) => {
      d.records = d.records.filter(
        (r) => r.expiresAtMs > nowMs && !(r.scope === scope && r.key === cleanKey),
      );
      d.records.unshift({
        key: cleanKey,
        scope,
        statusCode,
        responseJson: JSON.stringify(body),
        expiresAtMs: nowMs + Math.max(1000, ttlMs),
      });
      if (d.records.length > 1000) d.records.length = 1000;
    });
  },
};

export function buildSignedReplayRequest(
  url: string,
  payload: Record<string, unknown>,
  secret: string,
  timestampSec = Math.floor(Date.now() / 1000),
): { url: string; headers: Record<string, string>; body: string; signatureValid: boolean } {
  const body = JSON.stringify(payload);
  const signature = signWebhookPayload(body, secret, timestampSec);
  const check = verifyWebhookSignature(body, signature, secret, 300, timestampSec);
  return {
    url,
    headers: {
      "Content-Type": "application/json",
      "X-Nightshift-Signature": signature,
      "X-Nightshift-Replay": "true",
    },
    body,
    signatureValid: check.valid,
  };
}

import { promises as fs } from "node:fs";
import path from "node:path";
import { dataDir } from "@/lib/json-db";
import { newId } from "@/lib/nightshift/ids";
import { generateToken, signWebhookPayload } from "@/lib/platform/crypto";
import { safeFetch, validateOutboundUrl } from "@/lib/platform/http";
import { WEBHOOK_EVENTS, type WebhookEventType } from "./constants";

export { WEBHOOK_EVENTS, type WebhookEventType };

/**
 * Per-company outbound webhook subscriptions, HMAC-SHA256 payload signing,
 * delivery history logging, and exponential-backoff retry scheduling.
 */

export interface CompanyWebhook {
  id: string;
  url: string;
  description: string;
  secret: string;
  events: WebhookEventType[];
  enabled: boolean;
  createdAt: string;
  lastTriggeredAt?: string;
}

export interface WebhookDelivery {
  id: string;
  webhookId: string;
  event: WebhookEventType;
  statusCode: number | null;
  ok: boolean;
  attempt: number;
  durationMs: number;
  error?: string;
  deliveredAt: string;
}

interface WebhookStoreShape {
  webhooks: CompanyWebhook[];
  deliveries: WebhookDelivery[];
}

const MAX_DELIVERIES = 300;

function filePath(slug: string): string {
  return path.join(dataDir(), "apps", slug, "runtime-webhooks.json");
}

async function readStore(slug: string): Promise<WebhookStoreShape> {
  try {
    const raw = await fs.readFile(filePath(slug), "utf8");
    const parsed = JSON.parse(raw) as Partial<WebhookStoreShape>;
    return {
      webhooks: parsed.webhooks ?? [],
      deliveries: parsed.deliveries ?? [],
    };
  } catch {
    return { webhooks: [], deliveries: [] };
  }
}

async function writeStore(slug: string, data: WebhookStoreShape): Promise<void> {
  const file = filePath(slug);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmp, file);
}

/** Compute exponential backoff delay in milliseconds for retry attempt `n` (1-indexed). */
export function webhookRetryDelayMs(attempt: number): number {
  const capped = Math.min(6, Math.max(1, attempt));
  return 1000 * 2 ** (capped - 1);
}

export const companyWebhooks = {
  async list(slug: string): Promise<WebhookStoreShape> {
    return readStore(slug);
  },

  async create(
    slug: string,
    input: { url: string; description?: string; events: WebhookEventType[] },
  ): Promise<CompanyWebhook> {
    validateOutboundUrl(input.url, false);
    const data = await readStore(slug);
    const hook: CompanyWebhook = {
      id: newId("wh"),
      url: input.url.trim(),
      description: (input.description ?? "").trim(),
      secret: generateToken("whsec", 24),
      events: input.events.length ? input.events : ["test.ping"],
      enabled: true,
      createdAt: new Date().toISOString(),
    };
    data.webhooks.unshift(hook);
    await writeStore(slug, data);
    return hook;
  },

  async toggle(slug: string, webhookId: string, enabled: boolean): Promise<CompanyWebhook | null> {
    const data = await readStore(slug);
    const hook = data.webhooks.find((w) => w.id === webhookId);
    if (!hook) return null;
    hook.enabled = enabled;
    await writeStore(slug, data);
    return hook;
  },

  async remove(slug: string, webhookId: string): Promise<boolean> {
    const data = await readStore(slug);
    const before = data.webhooks.length;
    data.webhooks = data.webhooks.filter((w) => w.id !== webhookId);
    await writeStore(slug, data);
    return data.webhooks.length < before;
  },

  async dispatch(
    slug: string,
    event: WebhookEventType,
    payload: Record<string, unknown>,
  ): Promise<WebhookDelivery[]> {
    const data = await readStore(slug);
    const targets = data.webhooks.filter(
      (w) => w.enabled && (w.events.includes(event) || event === "test.ping"),
    );
    const results: WebhookDelivery[] = [];
    const bodyJson = JSON.stringify({
      id: newId("evt"),
      event,
      companySlug: slug,
      createdAt: new Date().toISOString(),
      data: payload,
    });

    for (const hook of targets) {
      const signature = signWebhookPayload(bodyJson, hook.secret);
      const started = Date.now();
      let statusCode: number | null = null;
      let ok = false;
      let error: string | undefined;
      let attempt = 1;

      try {
        const res = await safeFetch(hook.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Nightshift-Event": event,
            "X-Nightshift-Signature": signature,
          },
          body: bodyJson,
          timeoutMs: 8_000,
          retries: 1,
        });
        statusCode = res.status;
        ok = res.ok;
        attempt = res.attempts;
        if (!ok) error = `HTTP ${res.status}`;
      } catch (err) {
        error = err instanceof Error ? err.message : String(err);
      }

      const delivery: WebhookDelivery = {
        id: newId("dlv"),
        webhookId: hook.id,
        event,
        statusCode,
        ok,
        attempt,
        durationMs: Date.now() - started,
        error,
        deliveredAt: new Date().toISOString(),
      };
      hook.lastTriggeredAt = delivery.deliveredAt;
      data.deliveries.unshift(delivery);
      results.push(delivery);
    }

    if (data.deliveries.length > MAX_DELIVERIES) {
      data.deliveries.length = MAX_DELIVERIES;
    }
    if (targets.length) {
      await writeStore(slug, data);
    }
    return results;
  },
};

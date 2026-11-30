import { createJsonDb } from "@/lib/json-db";
import { newId } from "@/lib/nightshift/ids";
import { TIER_BY_KEY } from "@/lib/nightshift/tiers";
import type { TierKey } from "@/lib/nightshift/types";

/**
 * Multi-tenant usage metering, quota evaluation, and monthly overage calculator.
 */

export const METER_METRICS = [
  "api_requests",
  "agent_runs",
  "webhook_deliveries",
  "emails_sent",
  "storage_kb",
] as const;

export type MeterMetric = (typeof METER_METRICS)[number];

export interface UsageEvent {
  id: string;
  tenantId: string;
  metric: MeterMetric;
  quantity: number;
  month: string;
  recordedAt: string;
}

export interface TierQuotaLimits {
  api_requests: number;
  agent_runs: number;
  webhook_deliveries: number;
  emails_sent: number;
  storage_kb: number;
}

export const TIER_QUOTAS: Record<TierKey, TierQuotaLimits> = {
  free: { api_requests: 5_000, agent_runs: 10, webhook_deliveries: 250, emails_sent: 50, storage_kb: 10_240 },
  standard: { api_requests: 25_000, agent_runs: 20, webhook_deliveries: 2_500, emails_sent: 500, storage_kb: 51_200 },
  pro: { api_requests: 100_000, agent_runs: 50, webhook_deliveries: 10_000, emails_sent: 2_500, storage_kb: 204_800 },
  max: { api_requests: 500_000, agent_runs: 200, webhook_deliveries: 50_000, emails_sent: 10_000, storage_kb: 1_024_000 },
  max2: { api_requests: 1_000_000, agent_runs: 500, webhook_deliveries: 150_000, emails_sent: 25_000, storage_kb: 2_048_000 },
  max3: { api_requests: 2_500_000, agent_runs: 1_000, webhook_deliveries: 400_000, emails_sent: 75_000, storage_kb: 5_120_000 },
};

export interface QuotaMetricStatus {
  metric: MeterMetric;
  used: number;
  limit: number;
  utilizationPct: number;
  status: "ok" | "warning" | "exceeded";
}

export interface TenantQuotaReport {
  tenantId: string;
  month: string;
  tier: TierKey;
  metrics: QuotaMetricStatus[];
  recommendedUpgradeTier: TierKey | null;
}

interface UsageStoreShape {
  events: UsageEvent[];
}

const MAX_USAGE_EVENTS = 5000;
const usageDb = createJsonDb<UsageStoreShape>("usage-metering.json", () => ({ events: [] }));

export function currentBillingMonth(date = new Date()): string {
  return date.toISOString().slice(0, 7);
}

export function evaluateTenantQuotas(
  tenantId: string,
  tier: TierKey,
  totals: Partial<Record<MeterMetric, number>>,
  month = currentBillingMonth(),
): TenantQuotaReport {
  const limits = TIER_QUOTAS[tier];
  const metrics: QuotaMetricStatus[] = METER_METRICS.map((metric) => {
    const used = Math.max(0, totals[metric] ?? 0);
    const limit = limits[metric];
    const utilizationPct = limit > 0 ? Math.round((used / limit) * 100) : 0;
    const status = used > limit ? "exceeded" : utilizationPct >= 80 ? "warning" : "ok";
    return { metric, used, limit, utilizationPct, status };
  });

  const needsUpgrade = metrics.some((m) => m.status === "exceeded");
  const tierOrder: TierKey[] = ["free", "standard", "pro", "max", "max2", "max3"];
  const idx = tierOrder.indexOf(tier);
  const recommendedUpgradeTier =
    needsUpgrade && idx >= 0 && idx < tierOrder.length - 1 ? tierOrder[idx + 1]! : null;

  return {
    tenantId,
    month,
    tier,
    metrics,
    recommendedUpgradeTier,
  };
}

export function estimateTierMonthlyPriceUsd(tier: TierKey): number {
  return TIER_BY_KEY[tier].price;
}

export const usageMeter = {
  async record(tenantId: string, metric: MeterMetric, quantity = 1, date = new Date()): Promise<void> {
    if (quantity <= 0) return;
    const ev: UsageEvent = {
      id: newId("use"),
      tenantId,
      metric,
      quantity,
      month: currentBillingMonth(date),
      recordedAt: date.toISOString(),
    };
    await usageDb.update((d) => {
      d.events.unshift(ev);
      if (d.events.length > MAX_USAGE_EVENTS) d.events.length = MAX_USAGE_EVENTS;
    });
  },

  async summarizeMonth(tenantId: string, month = currentBillingMonth()): Promise<Record<MeterMetric, number>> {
    const d = await usageDb.read();
    const totals: Record<MeterMetric, number> = {
      api_requests: 0,
      agent_runs: 0,
      webhook_deliveries: 0,
      emails_sent: 0,
      storage_kb: 0,
    };
    for (const ev of d.events) {
      if (ev.tenantId === tenantId && ev.month === month) {
        totals[ev.metric] += ev.quantity;
      }
    }
    return totals;
  },

  async report(tenantId: string, tier: TierKey, month = currentBillingMonth()): Promise<TenantQuotaReport> {
    const totals = await this.summarizeMonth(tenantId, month);
    return evaluateTenantQuotas(tenantId, tier, totals, month);
  },
};

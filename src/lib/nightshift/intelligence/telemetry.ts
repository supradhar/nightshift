import { createJsonDb } from "@/lib/json-db";
import { newId } from "@/lib/nightshift/ids";
import { companyAutoRun, companyCadence, type AgentKey, type Company, type TierKey } from "@/lib/nightshift/types";
import { TIER_BY_KEY } from "@/lib/nightshift/tiers";

/**
 * Persistent AI run telemetry, model reliability metrics, and credit runway forecasting.
 */

export interface AgentTelemetryEvent {
  id: string;
  companyId: string;
  agent: AgentKey;
  model: string;
  promptTokens: number;
  completionTokens: number;
  latencyMs: number;
  qualityScore: number;
  fallbackUsed: boolean;
  ok: boolean;
  recordedAt: string;
}

interface TelemetryStoreShape {
  events: AgentTelemetryEvent[];
}

const MAX_TELEMETRY_EVENTS = 1500;
const telemetryDb = createJsonDb<TelemetryStoreShape>("nightshift-telemetry.json", () => ({ events: [] }));

export interface ModelStats {
  model: string;
  runs: number;
  successRatePct: number;
  fallbackRatePct: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  avgQualityScore: number;
  totalTokens: number;
}

export interface CreditForecast {
  tierKey: TierKey;
  creditsIncluded: number;
  creditsUsed: number;
  creditsRemaining: number;
  estimatedCyclesPerDay: number;
  estimatedCreditsPerCycle: number;
  projectedDaysRemaining: number | null;
  exhaustsBeforeReset: boolean;
}

function percentile(sorted: number[], pct: number): number {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((pct / 100) * sorted.length) - 1));
  return sorted[idx] ?? 0;
}

export function summarizeModelTelemetry(events: AgentTelemetryEvent[]): ModelStats[] {
  const groups = new Map<string, AgentTelemetryEvent[]>();
  for (const ev of events) {
    const arr = groups.get(ev.model) ?? [];
    arr.push(ev);
    groups.set(ev.model, arr);
  }

  const out: ModelStats[] = [];
  for (const [model, items] of groups.entries()) {
    const latencies = items.map((i) => i.latencyMs).sort((a, b) => a - b);
    const okCount = items.filter((i) => i.ok).length;
    const fbCount = items.filter((i) => i.fallbackUsed).length;
    const totalTokens = items.reduce((s, i) => s + i.promptTokens + i.completionTokens, 0);
    const avgQuality = Math.round(items.reduce((s, i) => s + i.qualityScore, 0) / items.length);

    out.push({
      model,
      runs: items.length,
      successRatePct: Math.round((okCount / items.length) * 100),
      fallbackRatePct: Math.round((fbCount / items.length) * 100),
      p50LatencyMs: percentile(latencies, 50),
      p95LatencyMs: percentile(latencies, 95),
      avgQualityScore: avgQuality,
      totalTokens,
    });
  }

  return out.sort((a, b) => b.runs - a.runs);
}

/** Forecast monthly credit runway based on company auto-run cadence and tier limits. */
export function forecastCreditRunway(input: {
  tierKey: TierKey;
  creditsUsed: number;
  companies: Array<Pick<Company, "autoRun" | "runCadence">>;
  now?: Date;
}): CreditForecast {
  const tier = TIER_BY_KEY[input.tierKey];
  const creditsIncluded = tier.credits;
  const creditsRemaining = Math.max(0, creditsIncluded - input.creditsUsed);
  const creditsPerCycle = tier.ads ? 9 : 8;

  let cyclesPerDay = 0;
  for (const c of input.companies) {
    if (!companyAutoRun(c)) continue;
    const cadence = companyCadence(c);
    if (cadence === "nightly") cyclesPerDay += 1;
    else if (cadence === "every4h") cyclesPerDay += 6;
    else if (cadence === "hourly") cyclesPerDay += 24;
    else cyclesPerDay += 48; // 24/7 ~15m cooldown + ~15m run
  }

  const dailyBurn = cyclesPerDay * creditsPerCycle;
  const projectedDaysRemaining =
    dailyBurn > 0 ? Number((creditsRemaining / dailyBurn).toFixed(1)) : null;

  const now = input.now ?? new Date();
  const daysInMonth = new Date(now.getUTCFullYear(), now.getUTCMonth() + 1, 0).getUTCDate();
  const daysLeftInMonth = Math.max(1, daysInMonth - now.getUTCDate() + 1);

  return {
    tierKey: input.tierKey,
    creditsIncluded,
    creditsUsed: input.creditsUsed,
    creditsRemaining,
    estimatedCyclesPerDay: cyclesPerDay,
    estimatedCreditsPerCycle: creditsPerCycle,
    projectedDaysRemaining,
    exhaustsBeforeReset: projectedDaysRemaining !== null && projectedDaysRemaining < daysLeftInMonth,
  };
}

export const telemetryStore = {
  async record(event: Omit<AgentTelemetryEvent, "id" | "recordedAt">): Promise<AgentTelemetryEvent> {
    const entry: AgentTelemetryEvent = {
      ...event,
      id: newId("tel"),
      recordedAt: new Date().toISOString(),
    };
    await telemetryDb.update((d) => {
      d.events.unshift(entry);
      if (d.events.length > MAX_TELEMETRY_EVENTS) {
        d.events.length = MAX_TELEMETRY_EVENTS;
      }
    });
    return entry;
  },

  async listForCompany(companyId: string, limit = 100): Promise<AgentTelemetryEvent[]> {
    const d = await telemetryDb.read();
    return d.events.filter((e) => e.companyId === companyId).slice(0, limit);
  },

  async modelSummary(companyId?: string): Promise<ModelStats[]> {
    const d = await telemetryDb.read();
    const subset = companyId ? d.events.filter((e) => e.companyId === companyId) : d.events;
    return summarizeModelTelemetry(subset);
  },
};

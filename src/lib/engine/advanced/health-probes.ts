import { safeFetch } from "@/lib/platform/http";

/**
 * Multi-endpoint health probe runner & SLA uptime percentage calculator for FlowForge.
 */

export interface ProbeTarget {
  id: string;
  name: string;
  url: string;
  expectedStatus?: number;
  maxLatencyMs?: number;
}

export interface ProbeResult {
  targetId: string;
  name: string;
  url: string;
  ok: boolean;
  status: number | null;
  latencyMs: number;
  error?: string;
  checkedAt: string;
}

export async function runHealthProbe(target: ProbeTarget): Promise<ProbeResult> {
  const started = Date.now();
  const checkedAt = new Date(started).toISOString();
  try {
    const res = await safeFetch(target.url, { method: "GET", timeoutMs: 8_000, retries: 0 });
    const expected = target.expectedStatus ?? 200;
    const withinLatency = target.maxLatencyMs === undefined || res.durationMs <= target.maxLatencyMs;
    const ok = res.status === expected && withinLatency;
    return {
      targetId: target.id,
      name: target.name,
      url: target.url,
      ok,
      status: res.status,
      latencyMs: res.durationMs,
      error: ok ? undefined : `Expected HTTP ${expected}, got ${res.status} (${res.durationMs}ms)`,
      checkedAt,
    };
  } catch (err) {
    return {
      targetId: target.id,
      name: target.name,
      url: target.url,
      ok: false,
      status: null,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : String(err),
      checkedAt,
    };
  }
}

export function calculateSlaPercentage(results: Array<Pick<ProbeResult, "ok">>): number {
  if (!results.length) return 100;
  const okCount = results.filter((r) => r.ok).length;
  return Number(((okCount / results.length) * 100).toFixed(2));
}

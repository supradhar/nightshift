/**
 * Query latency telemetry & slow-query ring buffer for the PostgreSQL / Neon driver.
 */

export interface SlowQueryEntry {
  sqlPreview: string;
  durationMs: number;
  rowCount: number;
  recordedAt: string;
}

const g = globalThis as unknown as {
  __nsDbMetrics?: {
    totalQueries: number;
    failedQueries: number;
    totalDurationMs: number;
    slowQueries: SlowQueryEntry[];
  };
};

g.__nsDbMetrics ??= {
  totalQueries: 0,
  failedQueries: 0,
  totalDurationMs: 0,
  slowQueries: [],
};

export function recordQueryTelemetry(
  sql: string,
  durationMs: number,
  rowCount: number,
  ok: boolean,
  slowThresholdMs = 250,
): void {
  const m = g.__nsDbMetrics!;
  m.totalQueries += 1;
  m.totalDurationMs += durationMs;
  if (!ok) m.failedQueries += 1;

  if (durationMs >= slowThresholdMs || !ok) {
    m.slowQueries.unshift({
      sqlPreview: sql.replace(/\s+/g, " ").trim().slice(0, 140),
      durationMs,
      rowCount,
      recordedAt: new Date().toISOString(),
    });
    if (m.slowQueries.length > 50) m.slowQueries.length = 50;
  }
}

export function getQueryPoolMetrics() {
  const m = g.__nsDbMetrics!;
  return {
    totalQueries: m.totalQueries,
    failedQueries: m.failedQueries,
    avgDurationMs: m.totalQueries > 0 ? Math.round(m.totalDurationMs / m.totalQueries) : 0,
    slowQueries: [...m.slowQueries],
  };
}

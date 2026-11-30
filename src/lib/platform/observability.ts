import crypto from "node:crypto";

/**
 * Structured logging, in-memory diagnostic ring buffer, and Prometheus-compatible metrics.
 */

export type LogLevel = "debug" | "info" | "warn" | "error";

export interface LogRecord {
  id: string;
  ts: string;
  level: LogLevel;
  component: string;
  message: string;
  traceId?: string;
  meta?: Record<string, unknown>;
}

const SECRET_KEY_RE = /(password|secret|token|apikey|api_key|authorization|cookie|smtpPass)/i;
const MAX_RING_LOGS = 400;

export function redactMeta(input: Record<string, unknown> | undefined): Record<string, unknown> | undefined {
  if (!input) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (SECRET_KEY_RE.test(k)) {
      out[k] = "[REDACTED]";
    } else if (v && typeof v === "object" && !Array.isArray(v)) {
      out[k] = redactMeta(v as Record<string, unknown>);
    } else {
      out[k] = v;
    }
  }
  return out;
}

interface MetricSample {
  name: string;
  help: string;
  type: "counter" | "gauge";
  values: Map<string, number>;
}

const g = globalThis as unknown as {
  __nsObservability?: {
    logs: LogRecord[];
    metrics: Map<string, MetricSample>;
    bootAt: string;
  };
};

g.__nsObservability ??= {
  logs: [],
  metrics: new Map(),
  bootAt: new Date().toISOString(),
};

function labelKey(labels?: Record<string, string | number>): string {
  if (!labels) return "";
  const entries = Object.entries(labels).sort(([a], [b]) => a.localeCompare(b));
  if (!entries.length) return "";
  return entries.map(([k, v]) => `${k}="${String(v).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`).join(",");
}

export function incrementCounter(
  name: string,
  help: string,
  labels?: Record<string, string | number>,
  delta = 1,
): void {
  const state = g.__nsObservability!;
  let metric = state.metrics.get(name);
  if (!metric) {
    metric = { name, help, type: "counter", values: new Map() };
    state.metrics.set(name, metric);
  }
  const key = labelKey(labels);
  metric.values.set(key, (metric.values.get(key) ?? 0) + delta);
}

export function setGauge(
  name: string,
  help: string,
  value: number,
  labels?: Record<string, string | number>,
): void {
  const state = g.__nsObservability!;
  let metric = state.metrics.get(name);
  if (!metric) {
    metric = { name, help, type: "gauge", values: new Map() };
    state.metrics.set(name, metric);
  }
  metric.values.set(labelKey(labels), value);
}

export function recordLog(
  level: LogLevel,
  component: string,
  message: string,
  meta?: Record<string, unknown>,
  traceId?: string,
): LogRecord {
  const entry: LogRecord = {
    id: crypto.randomUUID(),
    ts: new Date().toISOString(),
    level,
    component,
    message,
    traceId,
    meta: redactMeta(meta),
  };

  const logs = g.__nsObservability!.logs;
  logs.unshift(entry);
  if (logs.length > MAX_RING_LOGS) {
    logs.length = MAX_RING_LOGS;
  }

  incrementCounter("nightshift_logs_total", "Total structured log events", { level, component });
  return entry;
}

export function createLogger(component: string, traceId?: string) {
  return {
    debug: (message: string, meta?: Record<string, unknown>) => recordLog("debug", component, message, meta, traceId),
    info: (message: string, meta?: Record<string, unknown>) => recordLog("info", component, message, meta, traceId),
    warn: (message: string, meta?: Record<string, unknown>) => recordLog("warn", component, message, meta, traceId),
    error: (message: string, meta?: Record<string, unknown>) => recordLog("error", component, message, meta, traceId),
  };
}

export function recentLogs(filter?: { level?: LogLevel; component?: string; limit?: number }): LogRecord[] {
  const all = g.__nsObservability!.logs;
  const filtered = all.filter((item) => {
    if (filter?.level && item.level !== filter.level) return false;
    if (filter?.component && item.component !== filter.component) return false;
    return true;
  });
  return filtered.slice(0, filter?.limit ?? 100);
}

export function clearObservabilityState(): void {
  g.__nsObservability!.logs.length = 0;
  g.__nsObservability!.metrics.clear();
}

export function formatPrometheusMetrics(extraGauges: Array<{ name: string; help: string; value: number }> = []): string {
  const state = g.__nsObservability!;
  const lines: string[] = [
    "# HELP process_uptime_seconds Process uptime in seconds",
    "# TYPE process_uptime_seconds gauge",
    `process_uptime_seconds ${Math.round(process.uptime())}`,
  ];

  for (const gItem of extraGauges) {
    lines.push(`# HELP ${gItem.name} ${gItem.help}`);
    lines.push(`# TYPE ${gItem.name} gauge`);
    lines.push(`${gItem.name} ${gItem.value}`);
  }

  for (const metric of state.metrics.values()) {
    lines.push(`# HELP ${metric.name} ${metric.help}`);
    lines.push(`# TYPE ${metric.name} ${metric.type}`);
    for (const [lbl, val] of metric.values.entries()) {
      lines.push(lbl ? `${metric.name}{${lbl}} ${val}` : `${metric.name} ${val}`);
    }
  }
  return `${lines.join("\n")}\n`;
}

export function observabilitySnapshot() {
  const mem = process.memoryUsage();
  return {
    bootAt: g.__nsObservability!.bootAt,
    uptimeSec: Math.round(process.uptime()),
    memoryMb: {
      rss: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
      heapUsed: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
      heapTotal: Math.round((mem.heapTotal / 1024 / 1024) * 10) / 10,
    },
    bufferedLogs: g.__nsObservability!.logs.length,
    metricSeries: g.__nsObservability!.metrics.size,
  };
}

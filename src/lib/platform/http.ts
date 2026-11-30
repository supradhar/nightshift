import { incrementCounter } from "./observability";

/**
 * Hardened outbound HTTP client with SSRF private-network blocking,
 * bounded retries, response size limits, and per-host circuit breaking.
 */

export interface SafeFetchOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
  retries?: number;
  maxBytes?: number;
  allowPrivateHosts?: boolean;
}

export interface SafeFetchResult {
  ok: boolean;
  status: number;
  headers: Record<string, string>;
  bodyText: string;
  durationMs: number;
  attempts: number;
}

const PRIVATE_IPV4_RANGES: Array<[number, number]> = [
  [ipToNum("10.0.0.0"), ipToNum("10.255.255.255")],
  [ipToNum("127.0.0.0"), ipToNum("127.255.255.255")],
  [ipToNum("169.254.0.0"), ipToNum("169.254.255.255")],
  [ipToNum("172.16.0.0"), ipToNum("172.31.255.255")],
  [ipToNum("192.168.0.0"), ipToNum("192.168.255.255")],
  [ipToNum("0.0.0.0"), ipToNum("0.255.255.255")],
  [ipToNum("100.64.0.0"), ipToNum("100.127.255.255")],
];

function ipToNum(ip: string): number {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return -1;
  }
  return ((parts[0] << 24) >>> 0) + ((parts[1] << 16) >>> 0) + ((parts[2] << 8) >>> 0) + (parts[3] >>> 0);
}

/** Determine whether a hostname or literal IP resolves to a loopback/link-local/private target. */
export function isRestrictedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    lower === "localhost" ||
    lower.endsWith(".localhost") ||
    lower.endsWith(".local") ||
    lower.endsWith(".internal") ||
    lower === "::1" ||
    lower.startsWith("fe80:") ||
    lower.startsWith("fc") ||
    lower.startsWith("fd")
  ) {
    return true;
  }
  const num = ipToNum(lower);
  if (num >= 0) {
    return PRIVATE_IPV4_RANGES.some(([lo, hi]) => num >= lo && num <= hi);
  }
  return false;
}

/** Validate an outbound URL before issuing an HTTP request. */
export function validateOutboundUrl(rawUrl: string, allowPrivateHosts = false): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid URL: ${rawUrl}`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`Unsupported URL protocol: ${parsed.protocol}`);
  }
  if (!allowPrivateHosts && isRestrictedHost(parsed.hostname)) {
    throw new Error(`Blocked outbound request to restricted host: ${parsed.hostname}`);
  }
  return parsed;
}

interface CircuitState {
  failures: number;
  openedAtMs: number;
}

const g = globalThis as unknown as {
  __nsCircuits?: Map<string, CircuitState>;
};
g.__nsCircuits ??= new Map();

const CIRCUIT_FAILURE_THRESHOLD = 5;
const CIRCUIT_COOLDOWN_MS = 30_000;

export class CircuitBreaker {
  constructor(private readonly map = g.__nsCircuits!) {}

  isOpen(host: string, nowMs = Date.now()): boolean {
    const state = this.map.get(host);
    if (!state || state.failures < CIRCUIT_FAILURE_THRESHOLD) return false;
    if (nowMs - state.openedAtMs > CIRCUIT_COOLDOWN_MS) {
      this.map.delete(host);
      return false;
    }
    return true;
  }

  recordSuccess(host: string): void {
    this.map.delete(host);
  }

  recordFailure(host: string, nowMs = Date.now()): void {
    const prev = this.map.get(host) ?? { failures: 0, openedAtMs: nowMs };
    prev.failures += 1;
    if (prev.failures >= CIRCUIT_FAILURE_THRESHOLD) {
      prev.openedAtMs = nowMs;
    }
    this.map.set(host, prev);
  }

  reset(host?: string): void {
    if (host) this.map.delete(host);
    else this.map.clear();
  }
}

export const hostCircuitBreaker = new CircuitBreaker();

async function readLimitedText(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      const keep = value.byteLength - (total - maxBytes);
      if (keep > 0) chunks.push(value.subarray(0, keep));
      await reader.cancel().catch(() => undefined);
      break;
    }
    chunks.push(value);
  }

  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString("utf8");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Issue an outbound HTTP call with SSRF guards, retries on 5xx/network errors, and circuit breaking. */
export async function safeFetch(rawUrl: string, options: SafeFetchOptions = {}): Promise<SafeFetchResult> {
  const url = validateOutboundUrl(rawUrl, options.allowPrivateHosts ?? false);
  const host = url.host;
  if (hostCircuitBreaker.isOpen(host)) {
    throw new Error(`Circuit breaker open for host ${host}`);
  }

  const maxAttempts = Math.max(1, (options.retries ?? 1) + 1);
  const timeoutMs = options.timeoutMs ?? 10_000;
  const maxBytes = options.maxBytes ?? 512 * 1024;
  const started = Date.now();
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(url.toString(), {
        method: options.method ?? "GET",
        headers: options.headers,
        body: options.body,
        signal: AbortSignal.timeout(timeoutMs),
      });

      const bodyText = await readLimitedText(res, maxBytes);
      const headers: Record<string, string> = {};
      res.headers.forEach((v, k) => {
        headers[k] = v;
      });

      if (res.status >= 500 && attempt < maxAttempts) {
        hostCircuitBreaker.recordFailure(host);
        await sleep(Math.min(2_000, 200 * 2 ** (attempt - 1)));
        continue;
      }

      if (res.ok) hostCircuitBreaker.recordSuccess(host);
      else if (res.status >= 500) hostCircuitBreaker.recordFailure(host);

      incrementCounter("nightshift_outbound_http_total", "Outbound HTTP calls", {
        status: res.status,
      });

      return {
        ok: res.ok,
        status: res.status,
        headers,
        bodyText,
        durationMs: Date.now() - started,
        attempts: attempt,
      };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      hostCircuitBreaker.recordFailure(host);
      if (attempt < maxAttempts) {
        await sleep(Math.min(2_000, 200 * 2 ** (attempt - 1)));
      }
    }
  }

  throw lastError ?? new Error(`Request failed for ${host}`);
}

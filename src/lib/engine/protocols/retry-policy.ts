/**
 * Retry policies, Retry-After header parsing, and HTTP status retryability classification.
 */

export type BackoffStrategy = "constant" | "linear" | "exponential" | "decorrelated_jitter";

export interface RetryPolicy {
  strategy: BackoffStrategy;
  baseDelayMs: number;
  maxDelayMs: number;
  maxAttempts: number;
}

export const DEFAULT_RETRY_POLICY: RetryPolicy = {
  strategy: "exponential",
  baseDelayMs: 250,
  maxDelayMs: 30_000,
  maxAttempts: 4,
};

const RETRYABLE_HTTP_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

export function isRetryableHttpStatus(status: number): boolean {
  return RETRYABLE_HTTP_STATUS.has(status);
}

/** Parse either integer-seconds or HTTP-date Retry-After header into milliseconds. */
export function parseRetryAfterMs(headerValue: string | null | undefined, nowMs = Date.now()): number | null {
  if (!headerValue) return null;
  const trimmed = headerValue.trim();
  if (/^\d+$/.test(trimmed)) {
    return Math.max(0, Number(trimmed) * 1000);
  }
  const parsedDate = Date.parse(trimmed);
  if (Number.isFinite(parsedDate)) {
    return Math.max(0, parsedDate - nowMs);
  }
  return null;
}

export function computeBackoffDelayMs(
  attempt: number,
  policy: RetryPolicy,
  randomUnit = Math.random(),
): number {
  const safeAttempt = Math.max(1, attempt);
  const clampedUnit = Math.max(0, Math.min(1, randomUnit));
  let raw: number;

  switch (policy.strategy) {
    case "constant":
      raw = policy.baseDelayMs;
      break;
    case "linear":
      raw = policy.baseDelayMs * safeAttempt;
      break;
    case "exponential":
      raw = policy.baseDelayMs * 2 ** (safeAttempt - 1);
      break;
    case "decorrelated_jitter":
      raw = policy.baseDelayMs * 2 ** (safeAttempt - 1) * (0.5 + clampedUnit);
      break;
  }

  return Math.min(policy.maxDelayMs, Math.round(raw));
}

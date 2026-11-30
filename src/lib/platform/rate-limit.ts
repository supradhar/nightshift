/**
 * Sliding-window and token-bucket rate limiter with standard HTTP rate-limit headers.
 */

export interface RateLimitPolicy {
  id: string;
  limit: number;
  windowMs: number;
}

export const RATE_POLICIES: Record<string, RateLimitPolicy> = {
  api: { id: "api", limit: 120, windowMs: 60_000 },
  auth: { id: "auth", limit: 15, windowMs: 60_000 },
  ai: { id: "ai", limit: 20, windowMs: 60_000 },
  webhook: { id: "webhook", limit: 60, windowMs: 60_000 },
  export: { id: "export", limit: 10, windowMs: 60_000 },
};

export interface RateLimitDecision {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtMs: number;
  retryAfterSec: number;
}

interface BucketEntry {
  timestamps: number[];
  lastSeenMs: number;
}

const g = globalThis as unknown as {
  __nsRateBuckets?: Map<string, BucketEntry>;
};
g.__nsRateBuckets ??= new Map();

export class SlidingWindowLimiter {
  private readonly buckets: Map<string, BucketEntry>;
  private readonly maxKeys: number;

  constructor(buckets = g.__nsRateBuckets!, maxKeys = 10_000) {
    this.buckets = buckets;
    this.maxKeys = maxKeys;
  }

  /** Consume one unit for `key` under `policy` at `nowMs`. */
  check(key: string, policy: RateLimitPolicy, nowMs = Date.now()): RateLimitDecision {
    const bucketKey = `${policy.id}:${key}`;
    const cutoff = nowMs - policy.windowMs;
    const entry = this.buckets.get(bucketKey) ?? { timestamps: [], lastSeenMs: nowMs };
    entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);
    entry.lastSeenMs = nowMs;

    if (entry.timestamps.length >= policy.limit) {
      const oldest = entry.timestamps[0] ?? nowMs;
      const resetAtMs = oldest + policy.windowMs;
      const retryAfterSec = Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000));
      this.buckets.set(bucketKey, entry);
      return {
        allowed: false,
        limit: policy.limit,
        remaining: 0,
        resetAtMs,
        retryAfterSec,
      };
    }

    entry.timestamps.push(nowMs);
    this.buckets.set(bucketKey, entry);
    this.evictIfNeeded(nowMs, policy.windowMs);

    const oldest = entry.timestamps[0] ?? nowMs;
    return {
      allowed: true,
      limit: policy.limit,
      remaining: Math.max(0, policy.limit - entry.timestamps.length),
      resetAtMs: oldest + policy.windowMs,
      retryAfterSec: 0,
    };
  }

  /** Inspect remaining quota without consuming a token. */
  peek(key: string, policy: RateLimitPolicy, nowMs = Date.now()): RateLimitDecision {
    const bucketKey = `${policy.id}:${key}`;
    const cutoff = nowMs - policy.windowMs;
    const entry = this.buckets.get(bucketKey);
    const active = entry ? entry.timestamps.filter((ts) => ts > cutoff) : [];
    const remaining = Math.max(0, policy.limit - active.length);
    const oldest = active[0] ?? nowMs;
    const resetAtMs = oldest + policy.windowMs;
    return {
      allowed: remaining > 0,
      limit: policy.limit,
      remaining,
      resetAtMs,
      retryAfterSec: remaining > 0 ? 0 : Math.max(1, Math.ceil((resetAtMs - nowMs) / 1000)),
    };
  }

  /** Clear state for a single key or all keys (useful for tests). */
  reset(key?: string, policyId?: string): void {
    if (!key) {
      this.buckets.clear();
      return;
    }
    if (policyId) {
      this.buckets.delete(`${policyId}:${key}`);
      return;
    }
    for (const k of this.buckets.keys()) {
      if (k.endsWith(`:${key}`)) this.buckets.delete(k);
    }
  }

  private evictIfNeeded(nowMs: number, windowMs: number): void {
    if (this.buckets.size <= this.maxKeys) return;
    const staleCutoff = nowMs - windowMs * 2;
    for (const [k, entry] of this.buckets.entries()) {
      if (entry.lastSeenMs < staleCutoff) {
        this.buckets.delete(k);
      }
      if (this.buckets.size <= this.maxKeys) break;
    }
  }
}

export const rateLimiter = new SlidingWindowLimiter();

/** Format standard RFC/draft rate-limit HTTP headers for a decision. */
export function rateLimitHeaders(decision: RateLimitDecision): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(decision.limit),
    "X-RateLimit-Remaining": String(decision.remaining),
    "X-RateLimit-Reset": String(Math.ceil(decision.resetAtMs / 1000)),
  };
  if (!decision.allowed) {
    headers["Retry-After"] = String(decision.retryAfterSec);
  }
  return headers;
}

/** Extract a caller identifier from standard proxy/request headers. */
export function clientIdentityFromHeaders(headers: Headers, fallback = "local"): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = headers.get("x-real-ip")?.trim();
  return forwarded || realIp || fallback;
}

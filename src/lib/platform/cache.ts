/**
 * Bounded LRU + TTL cache with single-flight promise coalescing and tag invalidation.
 */

interface CacheRecord<V> {
  value: V;
  expiresAtMs: number;
  tags: Set<string>;
}

export class LruTtlCache<V = unknown> {
  private readonly store = new Map<string, CacheRecord<V>>();
  private readonly inflight = new Map<string, Promise<V>>();
  private hits = 0;
  private misses = 0;

  constructor(
    private readonly maxEntries = 500,
    private readonly defaultTtlMs = 60_000,
  ) {}

  get(key: string, nowMs = Date.now()): V | undefined {
    const rec = this.store.get(key);
    if (!rec) {
      this.misses += 1;
      return undefined;
    }
    if (rec.expiresAtMs <= nowMs) {
      this.store.delete(key);
      this.misses += 1;
      return undefined;
    }
    // Refresh recency by re-inserting at the end of Map iteration order.
    this.store.delete(key);
    this.store.set(key, rec);
    this.hits += 1;
    return rec.value;
  }

  set(key: string, value: V, options: { ttlMs?: number; tags?: string[]; nowMs?: number } = {}): void {
    const nowMs = options.nowMs ?? Date.now();
    const ttlMs = Math.max(1, options.ttlMs ?? this.defaultTtlMs);
    if (this.store.has(key)) this.store.delete(key);

    this.store.set(key, {
      value,
      expiresAtMs: nowMs + ttlMs,
      tags: new Set(options.tags ?? []),
    });

    while (this.store.size > this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) this.store.delete(oldestKey);
      else break;
    }
  }

  /** Return cached value or deduplicate concurrent loader calls for the same key. */
  async getOrLoad(
    key: string,
    loader: () => Promise<V>,
    options: { ttlMs?: number; tags?: string[] } = {},
  ): Promise<V> {
    const cached = this.get(key);
    if (cached !== undefined) return cached;

    const existingPromise = this.inflight.get(key);
    if (existingPromise) return existingPromise;

    const promise = loader()
      .then((val) => {
        this.set(key, val, options);
        return val;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, promise);
    return promise;
  }

  invalidate(key: string): boolean {
    return this.store.delete(key);
  }

  invalidateByTag(tag: string): number {
    let removed = 0;
    for (const [k, rec] of this.store.entries()) {
      if (rec.tags.has(tag)) {
        this.store.delete(k);
        removed += 1;
      }
    }
    return removed;
  }

  clear(): void {
    this.store.clear();
    this.inflight.clear();
    this.hits = 0;
    this.misses = 0;
  }

  stats() {
    const total = this.hits + this.misses;
    return {
      size: this.store.size,
      maxEntries: this.maxEntries,
      hits: this.hits,
      misses: this.misses,
      hitRatePct: total > 0 ? Math.round((this.hits / total) * 100) : 0,
    };
  }
}

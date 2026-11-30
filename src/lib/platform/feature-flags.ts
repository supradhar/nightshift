import { createJsonDb } from "@/lib/json-db";

/**
 * Deterministic tenant-targeted and percentage-rollout feature flag engine.
 */

export interface FeatureFlag {
  key: string;
  description: string;
  enabled: boolean;
  rolloutPct: number;
  allowTenants: string[];
  denyTenants: string[];
  updatedAt: string;
}

interface FlagStoreShape {
  flags: FeatureFlag[];
}

const DEFAULT_FLAGS: Omit<FeatureFlag, "updatedAt">[] = [
  {
    key: "nightshift.intelligence_tab",
    description: "Enable vertical playbooks and quality rubric scoring in Nightshift dashboard",
    enabled: true,
    rolloutPct: 100,
    allowTenants: [],
    denyTenants: [],
  },
  {
    key: "nightshift.postgres_dual_write",
    description: "Mirror JSON mutations to Neon Postgres when DATABASE_URL is configured",
    enabled: false,
    rolloutPct: 0,
    allowTenants: [],
    denyTenants: [],
  },
  {
    key: "flowforge.dag_parallel_waves",
    description: "Use DAG wave grouping analysis in workflow simulation and planner",
    enabled: true,
    rolloutPct: 100,
    allowTenants: [],
    denyTenants: [],
  },
  {
    key: "tapreview.anomaly_alerts",
    description: "Trigger rolling 7-day vs 30-day rating drop alerts",
    enabled: true,
    rolloutPct: 100,
    allowTenants: [],
    denyTenants: [],
  },
];

const flagDb = createJsonDb<FlagStoreShape>("feature-flags.json", () => ({
  flags: DEFAULT_FLAGS.map((f) => ({ ...f, updatedAt: new Date().toISOString() })),
}));

/** Deterministic FNV-1a 32-bit hash returning a 0..99 bucket for percentage rollouts. */
export function bucketPercent(flagKey: string, tenantId: string): number {
  const input = `${flagKey}:${tenantId}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % 100;
}

export function evaluateFeatureFlag(flag: FeatureFlag | undefined, tenantId: string): boolean {
  if (!flag || !flag.enabled) return false;
  if (flag.denyTenants.includes(tenantId)) return false;
  if (flag.allowTenants.includes(tenantId)) return true;
  if (flag.rolloutPct >= 100) return true;
  if (flag.rolloutPct <= 0) return false;
  return bucketPercent(flag.key, tenantId) < flag.rolloutPct;
}

export const featureFlags = {
  async list(): Promise<FeatureFlag[]> {
    const d = await flagDb.read();
    return [...d.flags].sort((a, b) => a.key.localeCompare(b.key));
  },

  async isEnabled(key: string, tenantId = "global"): Promise<boolean> {
    const d = await flagDb.read();
    return evaluateFeatureFlag(d.flags.find((f) => f.key === key), tenantId);
  },

  async upsert(input: {
    key: string;
    description?: string;
    enabled: boolean;
    rolloutPct?: number;
    allowTenants?: string[];
    denyTenants?: string[];
  }): Promise<FeatureFlag> {
    return flagDb.update((d) => {
      const existing = d.flags.find((f) => f.key === input.key);
      const now = new Date().toISOString();
      if (existing) {
        existing.enabled = input.enabled;
        if (input.description !== undefined) existing.description = input.description;
        if (input.rolloutPct !== undefined) existing.rolloutPct = Math.max(0, Math.min(100, input.rolloutPct));
        if (input.allowTenants !== undefined) existing.allowTenants = input.allowTenants;
        if (input.denyTenants !== undefined) existing.denyTenants = input.denyTenants;
        existing.updatedAt = now;
        return existing;
      }
      const created: FeatureFlag = {
        key: input.key.trim(),
        description: input.description?.trim() ?? "",
        enabled: input.enabled,
        rolloutPct: Math.max(0, Math.min(100, input.rolloutPct ?? 100)),
        allowTenants: input.allowTenants ?? [],
        denyTenants: input.denyTenants ?? [],
        updatedAt: now,
      };
      d.flags.push(created);
      return created;
    });
  },
};

import { promises as fs } from "node:fs";
import path from "node:path";
import { dataDir } from "@/lib/json-db";
import { newId } from "@/lib/nightshift/ids";
import { computeAuditHash } from "@/lib/platform/crypto";
import { serializeCsv } from "@/lib/platform/csv";

/**
 * Tamper-evident, hash-chained audit trail for company app mutations and admin actions.
 */

export interface AuditEntry {
  id: string;
  seq: number;
  ts: string;
  actor: string;
  action: string;
  target: string;
  meta: Record<string, unknown>;
  prevHash: string;
  entryHash: string;
}

export interface AuditVerificationResult {
  valid: boolean;
  totalEntries: number;
  brokenAtSeq?: number;
  reason?: string;
}

const GENESIS_HASH = "0".repeat(64);
const MAX_AUDIT_ENTRIES = 1000;

function filePath(scope: string): string {
  const safeScope = scope.replace(/[^a-z0-9_-]/gi, "_");
  return path.join(dataDir(), "audit", `${safeScope}.json`);
}

async function readChain(scope: string): Promise<AuditEntry[]> {
  try {
    const raw = await fs.readFile(filePath(scope), "utf8");
    const parsed = JSON.parse(raw) as { entries?: AuditEntry[] };
    return parsed.entries ?? [];
  } catch {
    return [];
  }
}

async function writeChain(scope: string, entries: AuditEntry[]): Promise<void> {
  const file = filePath(scope);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify({ entries }, null, 2), "utf8");
  await fs.rename(tmp, file);
}

function canonicalPayload(entry: Omit<AuditEntry, "entryHash">): string {
  return JSON.stringify({
    id: entry.id,
    seq: entry.seq,
    ts: entry.ts,
    actor: entry.actor,
    action: entry.action,
    target: entry.target,
    meta: entry.meta,
  });
}

/** Verify cryptographic continuity of an entire audit chain. */
export function verifyAuditChain(entries: AuditEntry[]): AuditVerificationResult {
  if (!entries.length) {
    return { valid: true, totalEntries: 0 };
  }

  const ordered = [...entries].sort((a, b) => a.seq - b.seq);
  for (let i = 0; i < ordered.length; i++) {
    const curr = ordered[i]!;
    if (i > 0) {
      const prev = ordered[i - 1]!;
      if (curr.prevHash !== prev.entryHash) {
        return {
          valid: false,
          totalEntries: ordered.length,
          brokenAtSeq: curr.seq,
          reason: `prevHash mismatch at seq ${curr.seq}`,
        };
      }
    }
    const expected = computeAuditHash(curr.prevHash, canonicalPayload({
      id: curr.id,
      seq: curr.seq,
      ts: curr.ts,
      actor: curr.actor,
      action: curr.action,
      target: curr.target,
      meta: curr.meta,
      prevHash: curr.prevHash,
    }));
    if (curr.entryHash !== expected) {
      return {
        valid: false,
        totalEntries: ordered.length,
        brokenAtSeq: curr.seq,
        reason: `entryHash mismatch at seq ${curr.seq}`,
      };
    }
  }

  return { valid: true, totalEntries: ordered.length };
}

export const auditTrail = {
  async append(
    scope: string,
    input: {
      actor: string;
      action: string;
      target: string;
      meta?: Record<string, unknown>;
    },
  ): Promise<AuditEntry> {
    const entries = await readChain(scope);
    const last = entries[entries.length - 1];
    const seq = last ? last.seq + 1 : 1;
    const prevHash = last ? last.entryHash : GENESIS_HASH;
    const base: Omit<AuditEntry, "entryHash"> = {
      id: newId("aud"),
      seq,
      ts: new Date().toISOString(),
      actor: input.actor.trim() || "system",
      action: input.action.trim(),
      target: input.target.trim(),
      meta: input.meta ?? {},
      prevHash,
    };
    const entry: AuditEntry = {
      ...base,
      entryHash: computeAuditHash(prevHash, canonicalPayload(base)),
    };
    entries.push(entry);
    const trimmed = entries.length > MAX_AUDIT_ENTRIES ? entries.slice(-MAX_AUDIT_ENTRIES) : entries;
    await writeChain(scope, trimmed);
    return entry;
  },

  async list(scope: string, filter?: { action?: string; actor?: string; limit?: number }): Promise<AuditEntry[]> {
    const entries = await readChain(scope);
    const filtered = entries.filter((e) => {
      if (filter?.action && !e.action.includes(filter.action)) return false;
      if (filter?.actor && !e.actor.toLowerCase().includes(filter.actor.toLowerCase())) return false;
      return true;
    });
    return [...filtered].reverse().slice(0, filter?.limit ?? 150);
  },

  async verify(scope: string): Promise<AuditVerificationResult> {
    const entries = await readChain(scope);
    return verifyAuditChain(entries);
  },

  async exportCsv(scope: string): Promise<string> {
    const entries = await readChain(scope);
    return serializeCsv(
      ["seq", "ts", "actor", "action", "target", "entryHash", "prevHash"],
      entries.map((e) => ({
        seq: e.seq,
        ts: e.ts,
        actor: e.actor,
        action: e.action,
        target: e.target,
        entryHash: e.entryHash,
        prevHash: e.prevHash,
      })),
    );
  },
};

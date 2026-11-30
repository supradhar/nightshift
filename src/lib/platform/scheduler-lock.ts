import { promises as fs } from "node:fs";
import path from "node:path";
import { dataDir } from "@/lib/json-db";

/**
 * Cooperative file-backed lease lock preventing overlapping scheduler or
 * Nightshift cycle executions across concurrent workers.
 */

export interface LockLease {
  key: string;
  ownerId: string;
  acquiredAt: string;
  expiresAt: string;
}

function lockPath(key: string): string {
  const safe = key.replace(/[^a-z0-9_-]/gi, "_");
  return path.join(dataDir(), "locks", `${safe}.lock.json`);
}

export async function acquireLease(
  key: string,
  ownerId: string,
  ttlMs = 120_000,
  nowMs = Date.now(),
): Promise<{ acquired: boolean; lease?: LockLease; heldBy?: string }> {
  const file = lockPath(key);
  await fs.mkdir(path.dirname(file), { recursive: true });

  try {
    const raw = await fs.readFile(file, "utf8");
    const existing = JSON.parse(raw) as LockLease;
    if (existing.ownerId !== ownerId && Date.parse(existing.expiresAt) > nowMs) {
      return { acquired: false, heldBy: existing.ownerId };
    }
  } catch {
    // Lock file does not exist or is unreadable; safe to claim.
  }

  const lease: LockLease = {
    key,
    ownerId,
    acquiredAt: new Date(nowMs).toISOString(),
    expiresAt: new Date(nowMs + Math.max(1000, ttlMs)).toISOString(),
  };

  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(lease, null, 2), "utf8");
  await fs.rename(tmp, file);
  return { acquired: true, lease };
}

export async function renewLease(
  key: string,
  ownerId: string,
  ttlMs = 120_000,
  nowMs = Date.now(),
): Promise<boolean> {
  const file = lockPath(key);
  try {
    const raw = await fs.readFile(file, "utf8");
    const existing = JSON.parse(raw) as LockLease;
    if (existing.ownerId !== ownerId) return false;
    existing.expiresAt = new Date(nowMs + Math.max(1000, ttlMs)).toISOString();
    await fs.writeFile(file, JSON.stringify(existing, null, 2), "utf8");
    return true;
  } catch {
    return false;
  }
}

export async function releaseLease(key: string, ownerId: string): Promise<boolean> {
  const file = lockPath(key);
  try {
    const raw = await fs.readFile(file, "utf8");
    const existing = JSON.parse(raw) as LockLease;
    if (existing.ownerId !== ownerId) return false;
    await fs.unlink(file);
    return true;
  } catch {
    return false;
  }
}

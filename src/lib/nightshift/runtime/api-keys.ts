import { promises as fs } from "node:fs";
import path from "node:path";
import { dataDir } from "@/lib/json-db";
import { newId } from "@/lib/nightshift/ids";
import { generateToken, sha256Hex } from "@/lib/platform/crypto";
import { API_KEY_SCOPES, type ApiKeyScope } from "./constants";

export { API_KEY_SCOPES, type ApiKeyScope };

/**
 * Per-company scoped API keys stored as SHA-256 hashes with prefix lookup,
 * expiration support, and scope enforcement.
 */

export interface StoredApiKey {
  id: string;
  name: string;
  prefix: string;
  keyHash: string;
  scopes: ApiKeyScope[];
  revoked: boolean;
  expiresAt?: string;
  lastUsedAt?: string;
  createdAt: string;
}

export interface IssuedApiKey {
  record: StoredApiKey;
  plaintextKey: string;
}

function filePath(slug: string): string {
  return path.join(dataDir(), "apps", slug, "runtime-api-keys.json");
}

async function readKeys(slug: string): Promise<StoredApiKey[]> {
  try {
    const raw = await fs.readFile(filePath(slug), "utf8");
    const parsed = JSON.parse(raw) as { keys?: StoredApiKey[] };
    return parsed.keys ?? [];
  } catch {
    return [];
  }
}

async function writeKeys(slug: string, keys: StoredApiKey[]): Promise<void> {
  const file = filePath(slug);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify({ keys }, null, 2), "utf8");
  await fs.rename(tmp, file);
}

export function keyHasScope(key: Pick<StoredApiKey, "scopes">, requiredScope: ApiKeyScope): boolean {
  return key.scopes.includes("admin") || key.scopes.includes(requiredScope);
}

export const companyApiKeys = {
  async list(slug: string): Promise<StoredApiKey[]> {
    return readKeys(slug);
  },

  async issue(
    slug: string,
    input: { name: string; scopes: ApiKeyScope[]; expiresInDays?: number },
  ): Promise<IssuedApiKey> {
    const keys = await readKeys(slug);
    const plaintextKey = generateToken("ns_live", 24);
    const expiresAt =
      input.expiresInDays && input.expiresInDays > 0
        ? new Date(Date.now() + input.expiresInDays * 86_400_000).toISOString()
        : undefined;

    const record: StoredApiKey = {
      id: newId("key"),
      name: input.name.trim() || "Default key",
      prefix: plaintextKey.slice(0, 14),
      keyHash: sha256Hex(plaintextKey),
      scopes: input.scopes.length ? input.scopes : ["read"],
      revoked: false,
      expiresAt,
      createdAt: new Date().toISOString(),
    };
    keys.unshift(record);
    await writeKeys(slug, keys);
    return { record, plaintextKey };
  },

  async verify(
    slug: string,
    plaintextKey: string,
    requiredScope: ApiKeyScope,
  ): Promise<{ valid: boolean; key?: StoredApiKey; reason?: string }> {
    const keys = await readKeys(slug);
    const hash = sha256Hex(plaintextKey.trim());
    const found = keys.find((k) => k.keyHash === hash);
    if (!found) return { valid: false, reason: "Invalid API key" };
    if (found.revoked) return { valid: false, reason: "API key has been revoked" };
    if (found.expiresAt && Date.parse(found.expiresAt) < Date.now()) {
      return { valid: false, reason: "API key has expired" };
    }
    if (!keyHasScope(found, requiredScope)) {
      return { valid: false, reason: `API key lacks required scope '${requiredScope}'` };
    }
    found.lastUsedAt = new Date().toISOString();
    await writeKeys(slug, keys);
    return { valid: true, key: found };
  },

  async revoke(slug: string, keyId: string): Promise<boolean> {
    const keys = await readKeys(slug);
    const target = keys.find((k) => k.id === keyId);
    if (!target) return false;
    target.revoked = true;
    await writeKeys(slug, keys);
    return true;
  },
};

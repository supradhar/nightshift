import { createJsonDb } from "@/lib/json-db";
import { decryptSecret, encryptSecret, maskSecret } from "@/lib/platform/crypto";
import { newId } from "@/lib/nightshift/ids";

/**
 * AES-256-GCM encrypted environment secrets vault for FlowForge workflows.
 */

export interface VaultSecret {
  id: string;
  name: string;
  description: string;
  ciphertext: string;
  updatedAt: string;
}

export interface MaskedVaultSecret {
  id: string;
  name: string;
  description: string;
  maskedPreview: string;
  updatedAt: string;
}

interface VaultStoreShape {
  secrets: VaultSecret[];
}

const NAME_RE = /^[A-Z][A-Z0-9_]{1,48}$/;
const vaultDb = createJsonDb<VaultStoreShape>("flowforge-secrets.json", () => ({ secrets: [] }));

export function extractSecretReferences(text: string): string[] {
  const refs = new Set<string>();
  const re = /\{\{\s*secrets\.([A-Z0-9_]+)\s*\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m[1]) refs.add(m[1]);
  }
  return [...refs];
}

export const secretsVault = {
  async listMasked(): Promise<MaskedVaultSecret[]> {
    const d = await vaultDb.read();
    return d.secrets
      .map((s) => {
        let preview = "****";
        try {
          preview = maskSecret(decryptSecret(s.ciphertext), 2, 2);
        } catch {
          preview = "****";
        }
        return {
          id: s.id,
          name: s.name,
          description: s.description,
          maskedPreview: preview,
          updatedAt: s.updatedAt,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  },

  async setSecret(name: string, plaintext: string, description = ""): Promise<MaskedVaultSecret> {
    const cleanName = name.trim().toUpperCase();
    if (!NAME_RE.test(cleanName)) {
      throw new Error("Secret name must match ^[A-Z][A-Z0-9_]{1,48}$ (e.g. SLACK_WEBHOOK_URL)");
    }
    if (!plaintext.trim()) {
      throw new Error("Secret value cannot be empty");
    }
    const ciphertext = encryptSecret(plaintext.trim());
    const now = new Date().toISOString();

    const saved = await vaultDb.update((d) => {
      const existing = d.secrets.find((s) => s.name === cleanName);
      if (existing) {
        existing.ciphertext = ciphertext;
        if (description.trim()) existing.description = description.trim();
        existing.updatedAt = now;
        return existing;
      }
      const created: VaultSecret = {
        id: newId("sec"),
        name: cleanName,
        description: description.trim(),
        ciphertext,
        updatedAt: now,
      };
      d.secrets.push(created);
      return created;
    });

    return {
      id: saved.id,
      name: saved.name,
      description: saved.description,
      maskedPreview: maskSecret(plaintext.trim(), 2, 2),
      updatedAt: saved.updatedAt,
    };
  },

  async resolveMap(): Promise<Record<string, string>> {
    const d = await vaultDb.read();
    const out: Record<string, string> = {};
    for (const s of d.secrets) {
      try {
        out[s.name] = decryptSecret(s.ciphertext);
      } catch {
        continue;
      }
    }
    return out;
  },

  async deleteSecret(id: string): Promise<boolean> {
    return vaultDb.update((d) => {
      const before = d.secrets.length;
      d.secrets = d.secrets.filter((s) => s.id !== id);
      return d.secrets.length < before;
    });
  },
};

import crypto from "node:crypto";

/**
 * Cryptographic helpers for secret envelope encryption, webhook HMAC signing,
 * API key hashing, and timing-safe token verification.
 */

const ENVELOPE_PREFIX = "enc:v1:";
const KEY_INFO = Buffer.from("nightshift-envelope-key-v1", "utf8");

/** Constant-time string comparison using SHA-256 digests so lengths never leak timing. */
export function timingSafeEqualText(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/** Generate a cryptographically random URL-safe token with an optional prefix. */
export function generateToken(prefix = "", byteLength = 24): string {
  const raw = crypto.randomBytes(byteLength).toString("base64url");
  return prefix ? `${prefix}_${raw}` : raw;
}

/** Compute hex-encoded SHA-256 hash of a UTF-8 string. */
export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

/** Derive a 32-byte AES-256 key from a master secret and salt via HKDF-SHA256. */
export function deriveKey(masterSecret: string, salt = "nightshift-platform"): Buffer {
  const derived = crypto.hkdfSync(
    "sha256",
    Buffer.from(masterSecret, "utf8"),
    Buffer.from(salt, "utf8"),
    KEY_INFO,
    32,
  );
  return Buffer.from(derived);
}

/** Resolve the application master secret, falling back to a process-local ephemeral key in dev. */
export function resolveMasterSecret(): string {
  const configured =
    process.env.NIGHTSHIFT_ENCRYPTION_KEY?.trim() ||
    process.env.ADMIN_PASSWORD?.trim() ||
    process.env.WEBHOOK_SECRET?.trim();
  if (configured) return configured;

  const g = globalThis as unknown as { __nsEphemeralSecret?: string };
  if (!g.__nsEphemeralSecret) {
    g.__nsEphemeralSecret = crypto.randomBytes(32).toString("hex");
  }
  return g.__nsEphemeralSecret;
}

/** Encrypt plaintext using AES-256-GCM with an authenticated envelope prefix. */
export function encryptSecret(plaintext: string, masterSecret = resolveMasterSecret()): string {
  if (!plaintext) return "";
  if (plaintext.startsWith(ENVELOPE_PREFIX)) return plaintext;
  const key = deriveKey(masterSecret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${ENVELOPE_PREFIX}${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

/** Decrypt an AES-256-GCM envelope. Passes through legacy unencrypted strings unchanged. */
export function decryptSecret(ciphertext: string, masterSecret = resolveMasterSecret()): string {
  if (!ciphertext) return "";
  if (!ciphertext.startsWith(ENVELOPE_PREFIX)) return ciphertext;
  const payload = ciphertext.slice(ENVELOPE_PREFIX.length);
  const parts = payload.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed encrypted secret envelope");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, "base64url");
  const tag = Buffer.from(tagB64, "base64url");
  const data = Buffer.from(dataB64, "base64url");
  const key = deriveKey(masterSecret);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(data), decipher.final()]);
  return plain.toString("utf8");
}

/** Sign an outbound webhook payload with timestamp replay protection: `t=<unix>,v1=<hex>`. */
export function signWebhookPayload(
  payload: string,
  secret: string,
  timestampSec = Math.floor(Date.now() / 1000),
): string {
  const signedContent = `${timestampSec}.${payload}`;
  const sig = crypto.createHmac("sha256", secret).update(signedContent, "utf8").digest("hex");
  return `t=${timestampSec},v1=${sig}`;
}

export interface VerifySignatureResult {
  valid: boolean;
  reason?: string;
  timestampSec?: number;
}

/** Verify a `t=<unix>,v1=<hex>` signature header within a maximum clock skew tolerance. */
export function verifyWebhookSignature(
  payload: string,
  header: string | null | undefined,
  secret: string,
  toleranceSec = 300,
  nowSec = Math.floor(Date.now() / 1000),
): VerifySignatureResult {
  if (!header) return { valid: false, reason: "Missing signature header" };
  const parts = new Map<string, string>();
  for (const segment of header.split(",")) {
    const idx = segment.indexOf("=");
    if (idx > 0) {
      parts.set(segment.slice(0, idx).trim(), segment.slice(idx + 1).trim());
    }
  }
  const rawTs = parts.get("t");
  const sig = parts.get("v1");
  if (!rawTs || !sig) return { valid: false, reason: "Malformed signature header" };
  const timestampSec = Number(rawTs);
  if (!Number.isFinite(timestampSec)) return { valid: false, reason: "Invalid signature timestamp" };
  if (Math.abs(nowSec - timestampSec) > toleranceSec) {
    return { valid: false, reason: "Signature timestamp outside tolerance window", timestampSec };
  }
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${timestampSec}.${payload}`, "utf8")
    .digest("hex");
  if (!timingSafeEqualText(sig, expected)) {
    return { valid: false, reason: "HMAC signature mismatch", timestampSec };
  }
  return { valid: true, timestampSec };
}

/** Mask a secret for safe display in admin/settings UI (e.g. `sk_l****7f2a`). */
export function maskSecret(secret: string | undefined, visibleHead = 4, visibleTail = 4): string {
  if (!secret) return "";
  if (secret.length <= visibleHead + visibleTail + 2) {
    return "*".repeat(Math.max(4, secret.length));
  }
  return `${secret.slice(0, visibleHead)}****${secret.slice(-visibleTail)}`;
}

/** Compute a deterministic hash chain entry for tamper-evident audit logs. */
export function computeAuditHash(prevHash: string, entryPayload: string): string {
  return sha256Hex(`${prevHash}|${entryPayload}`);
}

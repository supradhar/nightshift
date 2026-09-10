export const ADMIN_COOKIE = "ff_admin";

/** Runs in both Node and Edge runtimes, so Web Crypto only. */
export async function adminToken(password: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("flowforge-admin-session"));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function adminPassword(): string | undefined {
  return process.env.ADMIN_PASSWORD?.trim() || undefined;
}

export async function isAdminCookieValid(cookieValue: string | undefined): Promise<boolean> {
  const pw = adminPassword();
  if (!pw) return true;
  if (!cookieValue) return false;
  return cookieValue === (await adminToken(pw));
}

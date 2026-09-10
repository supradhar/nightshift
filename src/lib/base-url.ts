import { headers } from "next/headers";
import { NextResponse } from "next/server";

/** Same-origin 303 with a relative Location so CSP form-action 'self' is not broken by localhost vs 127.0.0.1. */
export function redirectTo(path: string, status = 303) {
  const location = path.startsWith("/") || /^https?:\/\//i.test(path) ? path : `/${path}`;
  return new NextResponse(null, { status, headers: { location } });
}

/** Public base URL for webhook links: PUBLIC_URL wins, otherwise derived from the request. */
export async function getBaseUrl(): Promise<string> {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:4820";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

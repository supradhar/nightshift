import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, isAdminCookieValid } from "@/lib/admin-auth";

const ADMIN_PREFIXES = ["/admin", "/workflows", "/runs", "/monetize", "/api/workflows", "/api/runs", "/api/status"];

/**
 * 1. Serves the chosen product at "/" (PRIMARY_PRODUCT=nightshift swaps the landing page).
 * 2. Guards the owner-only FlowForge area (automation admin + its APIs).
 * Public product routes, the public webhook trigger and the rating pages are untouched.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/") {
    if (process.env.PRIMARY_PRODUCT === "nightshift") {
      return NextResponse.rewrite(new URL("/nightshift", request.url));
    }
    return NextResponse.next();
  }

  if (!ADMIN_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return NextResponse.next();
  if (pathname === "/admin/login") return NextResponse.next();

  const ok = await isAdminCookieValid(request.cookies.get(ADMIN_COOKIE)?.value);
  if (ok) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Admin authentication required" }, { status: 401 });
  }
  const login = new URL("/admin/login", request.url);
  login.searchParams.set("next", pathname);
  return NextResponse.redirect(login);
}

export const config = {
  matcher: [
    "/",
    "/admin/:path*",
    "/workflows/:path*",
    "/runs",
    "/monetize",
    "/api/workflows/:path*",
    "/api/runs",
    "/api/status",
  ],
};

import { NextResponse } from "next/server";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { startCheckout } from "@/lib/nightshift/product/checkout";
import { isValidEmail } from "@/lib/nightshift/product/store";
import { redirectTo } from "@/lib/base-url";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) return redirectTo("/nightshift");
  const product = await ensureProvisioned(company);
  const fd = await req.formData();
  const email = String(fd.get("email") ?? "");
  const name = String(fd.get("name") ?? "");
  const password = String(fd.get("password") ?? "");
  if (!isValidEmail(email)) {
    return redirectTo(`/c/${slug}/checkout?error=email`);
  }
  const result = await startCheckout(company, product, { email, name, password: password.trim() || undefined });
  if ("error" in result) {
    return redirectTo(`/c/${slug}/checkout?error=pay`);
  }
  if (/^https?:\/\//i.test(result.url)) {
    return NextResponse.redirect(result.url, 303);
  }
  return redirectTo(result.url);
}

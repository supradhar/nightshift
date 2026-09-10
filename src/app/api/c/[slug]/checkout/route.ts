import { NextResponse } from "next/server";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { startCheckout } from "@/lib/nightshift/product/checkout";
import { isValidEmail } from "@/lib/nightshift/product/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) return NextResponse.redirect(new URL("/nightshift", req.url), 303);
  const product = await ensureProvisioned(company);
  const fd = await req.formData();
  const email = String(fd.get("email") ?? "");
  const name = String(fd.get("name") ?? "");
  if (!isValidEmail(email)) {
    return NextResponse.redirect(new URL(`/c/${slug}/checkout?error=email`, req.url), 303);
  }
  const result = await startCheckout(company, product, { email, name });
  if ("error" in result) {
    return NextResponse.redirect(new URL(`/c/${slug}/checkout?error=pay`, req.url), 303);
  }
  return NextResponse.redirect(new URL(result.url, req.url), 303);
}

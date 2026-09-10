import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned, publishLanding } from "@/lib/nightshift/product/provision";
import { productStore } from "@/lib/nightshift/product/store";
import { landingPageHtml } from "@/lib/nightshift/agents";
import { PRODUCT_CSP } from "@/lib/nightshift/product/html";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) {
    return new Response(
      `<!doctype html><title>Not found</title><p style="font-family:system-ui;padding:40px">This company does not exist.</p>`,
      { status: 404, headers: { "content-type": "text/html; charset=utf-8" } },
    );
  }
  await ensureProvisioned(company);
  let html = (await productStore.readLanding(slug)) || company.websiteHtml;
  if (!html) {
    html = await publishLanding(company, landingPageHtml(company), company.websiteStatus !== "live");
  }
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-security-policy": PRODUCT_CSP,
      "x-robots-tag": "noindex",
      "cache-control": "no-store",
    },
  });
}

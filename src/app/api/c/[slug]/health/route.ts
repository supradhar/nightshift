import { json, error } from "@/lib/api";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned, recordHealth, stackHealth } from "@/lib/nightshift/product/provision";
import { productStore } from "@/lib/nightshift/product/store";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) return error("Company not found", 404);
  const product = await ensureProvisioned(company);
  const landing = (await productStore.readLanding(slug)) || company.websiteHtml || "";
  const health = stackHealth(company, product, landing);
  await recordHealth(slug, health);
  return json({
    ok: health.ok,
    reason: health.reason,
    waitlist: health.waitlist,
    customers: health.customers,
    orders: health.orders,
    paidCents: health.paidCents,
    siteBytes: health.siteBytes,
    url: `/c/${slug}`,
  });
}

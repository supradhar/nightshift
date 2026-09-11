import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { getProductCustomer } from "@/lib/nightshift/product/auth";
import { expandScreenHtml } from "@/lib/nightshift/product/custom";
import { ProductAppShell } from "@/components/nightshift/product-app-shell";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; key: string }>;
}): Promise<Metadata> {
  const { slug, key } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  return { title: company ? `${key} · ${company.name}` : "Screen" };
}

export default async function CustomScreenPage({ params }: { params: Promise<{ slug: string; key: string }> }) {
  const { slug, key } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) notFound();
  const product = await ensureProvisioned(company);
  const screen = (product.screens ?? []).find((s) => s.key === key);
  if (!screen) notFound();
  const customer = await getProductCustomer(slug);
  const html = expandScreenHtml(screen.html, product);

  return (
    <ProductAppShell company={company} product={product} customer={customer} title={screen.title}>
      {screen.why ? <p className="mt-2 text-sm text-muted-foreground">{screen.why}</p> : null}
      <div className="ns-screen mt-8 [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:font-semibold [&_p]:mt-2 [&_p]:text-sm [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5" dangerouslySetInnerHTML={{ __html: html }} />
    </ProductAppShell>
  );
}

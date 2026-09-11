import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { ProductShell } from "@/components/nightshift/product-shell";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "You're on the list" };

export default async function JoinedPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) notFound();
  const product = await ensureProvisioned(company);

  return (
    <ProductShell company={company} product={product} title="You're on the list">
      <p className="mt-3 text-muted-foreground">
        We emailed you from {company.name} to confirm you are on the list. You can start a paid plan any time if you do not want to wait.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button render={<Link href={`/c/${company.slug}/checkout`} />}>Start a paid plan</Button>
        <Button variant="outline" render={<Link href={`/c/${company.slug}/app`} />}>
          Open the product
        </Button>
        <Button variant="outline" render={<Link href={`/c/${company.slug}`} />}>
          Back to the site
        </Button>
      </div>
    </ProductShell>
  );
}

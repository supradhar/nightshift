import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { productStore } from "@/lib/nightshift/product/store";
import { fulfillPaidOrder } from "@/lib/nightshift/product/checkout";
import { ProductShell } from "@/components/nightshift/product-shell";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "You're in" };

export default async function SuccessPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) notFound();
  const product = await ensureProvisioned(company);
  const orderId = typeof sp.order === "string" ? sp.order : "";
  const sessionId = typeof sp.session_id === "string" ? sp.session_id : undefined;
  if (orderId && sessionId) {
    await fulfillPaidOrder(company, orderId, "paid", sessionId);
  }
  const fresh = (await productStore.get(slug)) ?? product;
  const order = fresh.orders.find((o) => o.id === orderId);

  return (
    <ProductShell company={company} product={fresh} title="You're in">
      <p className="mt-3 text-muted-foreground">
        {order
          ? `${order.email} is on the ${product.plan.name} plan ($${(order.amountCents / 100).toFixed(2)}). ${
              order.status === "mock_paid" ? "This was a mock payment so you can test the loop." : "Stripe confirmed the payment."
            }`
          : `Thanks for trying ${company.name}.`}
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Button render={<Link href={`/c/${company.slug}/app`} />}>Open the product</Button>
        <Button variant="outline" render={<Link href={`/c/${company.slug}`} />}>
          Back to the site
        </Button>
      </div>
    </ProductShell>
  );
}

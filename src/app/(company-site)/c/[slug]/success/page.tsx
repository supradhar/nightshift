import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { productStore } from "@/lib/nightshift/product/store";
import { fulfillPaidOrder } from "@/lib/nightshift/product/checkout";
import { ProductShell } from "@/components/nightshift/product-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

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
  const customer = order ? fresh.customers.find((c) => c.email === order.email) : undefined;
  const needsPassword = Boolean(customer && !customer.passwordHash);

  return (
    <ProductShell company={company} product={fresh} title="You're in">
      <p className="mt-3 text-muted-foreground">
        {order
          ? `${order.email} is on the ${product.plan.name} plan ($${(order.amountCents / 100).toFixed(2)}). ${
              order.status === "mock_paid" ? "This was a mock payment so you can test the loop." : "Stripe confirmed the payment."
            }`
          : `Thanks for trying ${company.name}.`}
      </p>

      {needsPassword && customer ? (
        <form action={`/api/c/${company.slug}/session`} method="post" className="mt-8 grid max-w-md gap-4 rounded-2xl border border-border p-5">
          <input type="hidden" name="action" value="register" />
          <input type="hidden" name="email" value={customer.email} />
          <input type="hidden" name="name" value={customer.name} />
          <p className="font-medium">Set a password so you can sign back in</p>
          <div className="grid gap-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" />
          </div>
          <Button type="submit">Save password and open the product</Button>
        </form>
      ) : (
        <div className="mt-8 flex flex-wrap gap-3">
          <Button render={<Link href={`/c/${company.slug}/app`} />}>Open the product</Button>
          <Button variant="outline" render={<Link href={`/c/${company.slug}/login`} />}>
            Sign in
          </Button>
          <Button variant="outline" render={<Link href={`/c/${company.slug}`} />}>
            Back to the site
          </Button>
        </div>
      )}
    </ProductShell>
  );
}

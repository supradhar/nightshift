import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/reviews/auth";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { ProductShell } from "@/components/nightshift/product-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Company admin" };

export default async function ProductAdminPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/c/${slug}/admin`)}`);
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company || company.userId !== user.id) notFound();
  const product = await ensureProvisioned(company);
  const paid = product.orders.filter((o) => o.status === "paid" || o.status === "mock_paid");
  const revenue = paid.reduce((s, o) => s + o.amountCents, 0) / 100;

  return (
    <ProductShell company={company} product={product} title="Admin">
      <p className="mt-2 text-sm text-muted-foreground">
        Founder-only. {product.waitlist.length} on the waitlist · {product.customers.length} customers · {paid.length} paid · $
        {revenue.toFixed(2)} recorded.
      </p>
      <div className="mt-4">
        <Button variant="outline" size="sm" render={<Link href={`/nightshift/dashboard/${company.slug}/stack`} />}>
          Open stack in Nightshift
        </Button>
      </div>

      <section className="mt-10">
        <h2 className="font-semibold">Waitlist</h2>
        <ul className="mt-3 divide-y divide-border text-sm">
          {!product.waitlist.length && <li className="py-6 text-muted-foreground">No signups yet. Share the public site.</li>}
          {product.waitlist.map((w) => (
            <li key={w.id} className="flex flex-wrap items-center gap-2 py-2">
              <span className="font-medium">{w.name || w.email}</span>
              <span className="text-muted-foreground">{w.email}</span>
              <span className="ml-auto text-xs text-muted-foreground">{w.createdAt.slice(0, 10)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-10">
        <h2 className="font-semibold">Orders</h2>
        <ul className="mt-3 divide-y divide-border text-sm">
          {!product.orders.length && <li className="py-6 text-muted-foreground">No checkout yet.</li>}
          {product.orders.map((o) => (
            <li key={o.id} className="flex flex-wrap items-center gap-2 py-2">
              <span className="font-medium">{o.email}</span>
              <Badge variant="secondary">{o.status}</Badge>
              <span className="ml-auto">${(o.amountCents / 100).toFixed(2)}</span>
            </li>
          ))}
        </ul>
      </section>
    </ProductShell>
  );
}

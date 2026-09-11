import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { getProductCustomer } from "@/lib/nightshift/product/auth";
import { recordTitle } from "@/lib/nightshift/product/spec";
import { ProductAppShell } from "@/components/nightshift/product-app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  return { title: company ? `${company.name} product` : "Product" };
}

export default async function ProductHomePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) notFound();
  const product = await ensureProvisioned(company);
  const spec = product.spec;
  if (!spec) notFound();
  const customer = await getProductCustomer(slug);
  const paid = product.orders.filter((o) => o.status === "paid" || o.status === "mock_paid").length;

  return (
    <ProductAppShell company={company} product={product} customer={customer} title={spec.productTitle}>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Badge>Live</Badge>
        <span className="text-sm text-muted-foreground">{spec.oneLiner}</span>
      </div>
      <p className="mt-4 max-w-2xl text-sm text-muted-foreground">
        This is the shipped product for {company.name}: data model, screens, seeded records, customer accounts, waitlist and
        checkout. It is not a mock.
      </p>

      <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {spec.entities.map((e) => (
          <Link key={e.key} href={`/c/${company.slug}/app/${e.key}`} className="rounded-2xl border border-border bg-card px-4 py-4 hover:border-foreground/30">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{e.plural}</dt>
            <dd className="mt-1 text-2xl font-semibold tracking-tight">{product.tables[e.key]?.length ?? 0}</dd>
          </Link>
        ))}
        <div className="rounded-2xl border border-border bg-card px-4 py-4">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Paying</dt>
          <dd className="mt-1 text-2xl font-semibold tracking-tight">{paid}</dd>
        </div>
      </dl>

      <div className="mt-6 flex flex-wrap gap-2">
        {spec.entities.some((e) => e.printable) ? (
          <Button render={<Link href={`/c/${company.slug}/app/sheet`} />}>Print driver sheet</Button>
        ) : null}
        <Button variant="outline" render={<Link href={`/c/${company.slug}/checkout`} />}>
          ${((product.plan.priceCents ?? 0) / 100).toFixed(0)}/mo
        </Button>
      </div>

      <section className="mt-10">
        <h2 className="font-semibold">Recent activity</h2>
        <ul className="mt-3 divide-y divide-border text-sm">
          {!product.events.length && <li className="py-6 text-muted-foreground">No events yet.</li>}
          {product.events.slice(0, 8).map((ev) => (
            <li key={ev.id} className="flex justify-between gap-3 py-2">
              <span>{ev.detail}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{ev.createdAt.slice(0, 16).replace("T", " ")}</span>
            </li>
          ))}
        </ul>
      </section>

      {spec.entities.slice(0, 1).map((e) => {
        const rows = (product.tables[e.key] ?? []).slice(0, 5);
        return (
          <section key={e.key} className="mt-10">
            <h2 className="font-semibold capitalize">Latest {e.plural}</h2>
            <ul className="mt-3 grid gap-3">
              {rows.map((row) => (
                <li key={row.id} className="rounded-2xl border border-border bg-card px-4 py-3">
                  <p className="font-medium">{recordTitle(e, row)}</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {e.fields
                      .filter((f) => f.key !== e.titleField && row.fields[f.key])
                      .slice(0, 3)
                      .map((f) => row.fields[f.key])
                      .join(" · ")}
                  </p>
                </li>
              ))}
            </ul>
            <div className="mt-4">
              <Button variant="outline" size="sm" render={<Link href={`/c/${company.slug}/app/${e.key}`} />}>
                Open {e.plural}
              </Button>
            </div>
          </section>
        );
      })}
    </ProductAppShell>
  );
}

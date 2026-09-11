import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { getProductCustomer } from "@/lib/nightshift/product/auth";
import { hasFeature } from "@/lib/nightshift/product/features";
import { ProductAppShell } from "@/components/nightshift/product-app-shell";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  return { title: company ? `Insights · ${company.name}` : "Insights" };
}

export default async function InsightsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) notFound();
  const product = await ensureProvisioned(company);
  if (!hasFeature(product, "analytics")) notFound();
  const customer = await getProductCustomer(slug);
  const spec = product.spec;
  const paid = product.orders.filter((o) => o.status === "paid" || o.status === "mock_paid").length;
  const wait = product.waitlist.length;

  return (
    <ProductAppShell company={company} product={product} customer={customer} title="Insights">
      <p className="mt-2 text-sm text-muted-foreground">Numbers from the live company database, not a mock dashboard.</p>
      <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Waitlist" value={wait} />
        <Stat label="Customers" value={product.customers.length} />
        <Stat label="Paid" value={paid} />
        <Stat label="Conversion" value={wait ? `${Math.round((paid / wait) * 100)}%` : "—"} />
      </dl>
      <div className="mt-10 grid gap-6 sm:grid-cols-2">
        {(spec?.entities ?? []).map((e) => {
          const rows = product.tables[e.key] ?? [];
          const statusKey = e.statusField;
          const buckets = statusKey
            ? [...new Set(rows.map((r) => r.fields[statusKey] || "unset"))].map((s) => ({
                s,
                n: rows.filter((r) => (r.fields[statusKey] || "unset") === s).length,
              }))
            : [{ s: "total", n: rows.length }];
          const max = Math.max(1, ...buckets.map((b) => b.n));
          return (
            <section key={e.key} className="rounded-2xl border border-border p-5">
              <h2 className="font-medium capitalize">{e.plural}</h2>
              <p className="text-sm text-muted-foreground">{rows.length} records</p>
              <ul className="mt-4 grid gap-2">
                {buckets.map((b) => (
                  <li key={b.s}>
                    <div className="flex justify-between text-sm">
                      <span>{b.s}</span>
                      <span>{b.n}</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/10">
                      <div className="h-full rounded-full bg-foreground" style={{ width: `${(b.n / max) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </ProductAppShell>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-border px-4 py-4">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tracking-tight">{value}</dd>
    </div>
  );
}

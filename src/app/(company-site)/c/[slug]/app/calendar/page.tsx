import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { getProductCustomer } from "@/lib/nightshift/product/auth";
import { dayField, hasFeature, WEEKDAYS } from "@/lib/nightshift/product/features";
import { recordTitle } from "@/lib/nightshift/product/spec";
import { ProductAppShell } from "@/components/nightshift/product-app-shell";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  return { title: company ? `Calendar · ${company.name}` : "Calendar" };
}

export default async function CalendarPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) notFound();
  const product = await ensureProvisioned(company);
  if (!hasFeature(product, "calendar")) notFound();
  const customer = await getProductCustomer(slug);
  const entity = product.spec?.entities.find((e) => dayField(e)) ?? product.spec?.entities[0];
  const field = dayField(entity);
  const rows = entity ? product.tables[entity.key] ?? [] : [];

  return (
    <ProductAppShell company={company} product={product} customer={customer} title="Week">
      <p className="mt-2 text-sm text-muted-foreground">
        {entity ? `${entity.plural} laid out across the week.` : "No dated entity yet."}
      </p>
      <div className="mt-8 grid gap-3 md:grid-cols-7">
        {WEEKDAYS.map((d) => {
          const items = field && entity ? rows.filter((r) => r.fields[field] === d) : [];
          return (
            <section key={d} className="rounded-2xl border border-border p-3">
              <h2 className="text-sm font-semibold">{d}</h2>
              <ul className="mt-2 grid gap-2">
                {!items.length && <li className="text-xs text-muted-foreground">—</li>}
                {items.map((r) => (
                  <li key={r.id} className="rounded-lg border border-border px-2 py-1 text-xs">
                    {entity ? recordTitle(entity, r) : r.id.slice(0, 6)}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {entity ? (
        <p className="mt-6 text-sm">
          <Link href={`/c/${company.slug}/app/${entity.key}`} className="underline-offset-4 hover:underline">
            Open {entity.plural}
          </Link>
        </p>
      ) : null}
    </ProductAppShell>
  );
}

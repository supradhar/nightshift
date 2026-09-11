import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { getProductCustomer } from "@/lib/nightshift/product/auth";
import { recordTitle } from "@/lib/nightshift/product/spec";
import { ProductAppShell } from "@/components/nightshift/product-app-shell";
import { PrintSheetButton } from "@/components/nightshift/print-sheet-button";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  return { title: company ? `Print sheet · ${company.name}` : "Print sheet" };
}

export default async function PrintSheetPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) notFound();
  const product = await ensureProvisioned(company);
  const spec = product.spec;
  if (!spec) notFound();
  const customer = await getProductCustomer(slug);
  const printable = spec.entities.filter((e) => e.printable);
  const entities = printable.length ? printable : spec.entities.slice(0, 1);

  return (
    <ProductAppShell company={company} product={product} customer={customer} title="Operator sheet">
      <p className="mt-2 text-sm text-muted-foreground print:hidden">
        Print this and take it on the road. It is generated from the live {spec.productTitle} database, not a mock.
      </p>
      <div className="mt-4 print:hidden">
        <PrintSheetButton />
      </div>
      <p className="mt-6 hidden text-sm print:block">
        {company.name} · {new Date().toISOString().slice(0, 10)} · {spec.oneLiner}
      </p>
      {entities.map((entity) => {
        const rows = product.tables[entity.key] ?? [];
        return (
          <section key={entity.key} className="mt-8 break-inside-avoid">
            <h2 className="text-lg font-semibold capitalize">{entity.plural}</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border">
                    {entity.fields.map((f) => (
                      <th key={f.key} className="px-2 py-2 font-medium">
                        {f.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {!rows.length && (
                    <tr>
                      <td className="px-2 py-6 text-muted-foreground" colSpan={entity.fields.length}>
                        No {entity.plural} yet.
                      </td>
                    </tr>
                  )}
                  {rows.map((row) => (
                    <tr key={row.id} className="border-b border-border">
                      {entity.fields.map((f) => (
                        <td key={f.key} className="px-2 py-2 align-top">
                          {f.key === entity.titleField ? recordTitle(entity, row) : row.fields[f.key] || "—"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </ProductAppShell>
  );
}

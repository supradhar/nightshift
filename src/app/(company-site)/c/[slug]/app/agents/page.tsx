import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { getProductCustomer } from "@/lib/nightshift/product/auth";
import { hasFeature } from "@/lib/nightshift/product/features";
import { ProductAppShell } from "@/components/nightshift/product-app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  return { title: company ? `Agents · ${company.name}` : "Agents" };
}

export default async function AgentsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) notFound();
  const product = await ensureProvisioned(company);
  if (!hasFeature(product, "agents")) notFound();
  const customer = await getProductCustomer(slug);

  return (
    <ProductAppShell company={company} product={product} customer={customer} title="Agents">
      <p className="mt-2 text-sm text-muted-foreground">
        Named agents with instructions. Run one and it writes a result using this company’s idea and knowledge base.
      </p>
      <ul className="mt-8 grid gap-4">
        {!product.assistants.length && (
          <li className="rounded-2xl border border-dashed border-border px-5 py-10 text-sm text-muted-foreground">
            No agents yet. The Engineer seeds them when this module ships.
          </li>
        )}
        {product.assistants.map((a) => (
          <li key={a.id} className="rounded-2xl border border-border p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium">{a.name}</p>
                  <Badge variant="secondary">{a.role}</Badge>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{a.instructions}</p>
              </div>
              <form action={`/api/c/${company.slug}/ai`} method="post">
                <input type="hidden" name="action" value="run" />
                <input type="hidden" name="id" value={a.id} />
                <Button type="submit">Run</Button>
              </form>
            </div>
            {a.lastOutput ? (
              <div className="mt-4 rounded-xl border border-border px-4 py-3 text-sm">
                <p className="text-xs uppercase tracking-wide opacity-60">
                  Last run {a.lastRunAt?.slice(0, 16).replace("T", " ")}
                </p>
                <p className="mt-2 whitespace-pre-wrap">{a.lastOutput}</p>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </ProductAppShell>
  );
}

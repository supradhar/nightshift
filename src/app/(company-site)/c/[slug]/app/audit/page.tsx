import { auditTrail } from "@/lib/nightshift/runtime/audit";
import { loadCompanyProductApp } from "@/lib/nightshift/runtime/page-loader";
import { ProductAppShell } from "@/components/nightshift/product-app-shell";
import { AuditPanel } from "@/components/nightshift/runtime/audit-panel";

export const dynamic = "force-dynamic";

export default async function ProductAuditPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company, product, customer } = await loadCompanyProductApp(slug);
  const [entries, verification] = await Promise.all([
    auditTrail.list(slug, { limit: 150 }),
    auditTrail.verify(slug),
  ]);

  return (
    <ProductAppShell company={company} product={product} customer={customer} title="Audit log">
      <AuditPanel slug={slug} entries={entries} verification={verification} />
    </ProductAppShell>
  );
}

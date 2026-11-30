import { companyCrm, summarizePipeline } from "@/lib/nightshift/runtime/crm";
import { loadCompanyProductApp } from "@/lib/nightshift/runtime/page-loader";
import { ProductAppShell } from "@/components/nightshift/product-app-shell";
import { CrmPanel } from "@/components/nightshift/runtime/crm-panel";

export const dynamic = "force-dynamic";

export default async function ProductCrmPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company, product, customer } = await loadCompanyProductApp(slug);
  const deals = await companyCrm.listDeals(slug);
  const summary = summarizePipeline(deals);

  return (
    <ProductAppShell company={company} product={product} customer={customer} title="CRM pipeline">
      <CrmPanel slug={slug} initialDeals={deals} initialSummary={summary} />
    </ProductAppShell>
  );
}

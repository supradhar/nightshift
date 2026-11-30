import { billingPortal, summarizeProductBilling } from "@/lib/nightshift/runtime/billing-portal";
import { loadCompanyProductApp } from "@/lib/nightshift/runtime/page-loader";
import { ProductAppShell } from "@/components/nightshift/product-app-shell";
import { BillingPanel } from "@/components/nightshift/runtime/billing-panel";

export const dynamic = "force-dynamic";

export default async function ProductBillingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company, product, customer } = await loadCompanyProductApp(slug);
  const store = await billingPortal.load(slug);
  const summary = summarizeProductBilling(product, store.invoices);

  return (
    <ProductAppShell company={company} product={product} customer={customer} title="Billing & invoices">
      <BillingPanel
        slug={slug}
        initialSummary={summary}
        initialPromos={store.promos}
        initialInvoices={store.invoices}
      />
    </ProductAppShell>
  );
}

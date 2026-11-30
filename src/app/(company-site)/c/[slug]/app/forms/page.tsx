import { companyForms } from "@/lib/nightshift/runtime/forms";
import { loadCompanyProductApp } from "@/lib/nightshift/runtime/page-loader";
import { ProductAppShell } from "@/components/nightshift/product-app-shell";
import { FormsPanel } from "@/components/nightshift/runtime/forms-panel";

export const dynamic = "force-dynamic";

export default async function ProductFormsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company, product, customer } = await loadCompanyProductApp(slug);
  await companyForms.ensureDefaultForm(slug, company.name);
  const store = await companyForms.list(slug);

  return (
    <ProductAppShell company={company} product={product} customer={customer} title="Intake forms">
      <FormsPanel
        slug={slug}
        initialForms={store.forms}
        initialSubmissions={store.submissions.slice(0, 50)}
      />
    </ProductAppShell>
  );
}

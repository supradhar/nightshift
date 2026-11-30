import { maskSecret } from "@/lib/platform/crypto";
import { companyApiKeys } from "@/lib/nightshift/runtime/api-keys";
import { loadCompanyProductApp } from "@/lib/nightshift/runtime/page-loader";
import { companyWebhooks } from "@/lib/nightshift/runtime/webhooks";
import { ProductAppShell } from "@/components/nightshift/product-app-shell";
import { WebhooksPanel } from "@/components/nightshift/runtime/webhooks-panel";

export const dynamic = "force-dynamic";

export default async function ProductWebhooksPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company, product, customer } = await loadCompanyProductApp(slug);
  const [hookData, keys] = await Promise.all([
    companyWebhooks.list(slug),
    companyApiKeys.list(slug),
  ]);

  return (
    <ProductAppShell company={company} product={product} customer={customer} title="Webhooks & API keys">
      <WebhooksPanel
        slug={slug}
        initialWebhooks={hookData.webhooks.map((w) => ({ ...w, secret: maskSecret(w.secret, 6, 4) }))}
        initialDeliveries={hookData.deliveries.slice(0, 50)}
        initialKeys={keys.map(({ keyHash: _omit, ...rest }) => {
          void _omit;
          return rest;
        })}
      />
    </ProductAppShell>
  );
}

import type { Company } from "@/lib/nightshift/types";
import type { CompanyProduct } from "./types";
import { evaluateProductActivation } from "./onboarding";

/**
 * Generates a portable Markdown executive dossier summarizing a provisioned
 * company product's schema, records, revenue, waitlist, and shipped screens.
 */

export function buildProductDossierMarkdown(company: Company, product: CompanyProduct): string {
  const activation = evaluateProductActivation(product);
  const paidOrders = product.orders.filter((o) => o.status === "paid" || o.status === "mock_paid");
  const totalRevenueUsd = (paidOrders.reduce((s, o) => s + o.amountCents, 0) / 100).toFixed(2);

  const entityLines = (product.spec?.entities ?? []).map((e) => {
    const count = product.tables[e.key]?.length ?? 0;
    const cols = e.fields.map((f) => `\`${f.key}\``).join(", ");
    return `- **${e.plural}** (\`${e.key}\`, ${count} records): ${cols}`;
  });

  const screenLines = (product.screens ?? []).map(
    (s) => `- **${s.title}** (\`/c/${company.slug}/app/x/${s.key}\`): ${s.why}`,
  );

  return [
    `# ${company.name} — Product Dossier`,
    "",
    `> ${product.spec?.oneLiner || company.idea}`,
    "",
    "## Activation & Traction",
    `- **Activation score:** ${activation.activationPct}%`,
    `- **Waitlist signups:** ${product.waitlist.length}`,
    `- **Registered customers:** ${product.customers.length}`,
    `- **Paid orders:** ${paidOrders.length} ($${totalRevenueUsd})`,
    `- **Enabled modules:** ${product.features.join(", ") || "core"}`,
    "",
    "## Data Entities",
    ...(entityLines.length ? entityLines : ["- No entities provisioned yet."]),
    "",
    "## Custom Shipped Screens",
    ...(screenLines.length ? screenLines : ["- No custom screens shipped yet."]),
    "",
    "## Next Milestone",
    `- ${activation.nextRecommendedAction}`,
    "",
  ].join("\n");
}

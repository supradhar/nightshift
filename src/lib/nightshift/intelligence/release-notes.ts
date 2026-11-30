import type { AgentTask, Company } from "@/lib/nightshift/types";
import type { CompanyProduct } from "@/lib/nightshift/product/types";

/**
 * Generates weekly founder/investor progress updates combining shipped engineering
 * items, waitlist traction, revenue ledger totals, and next priorities.
 */

export interface InvestorUpdateReport {
  periodLabel: string;
  shippedCount: number;
  openBacklogCount: number;
  waitlistTotal: number;
  paidRevenueUsd: number;
  markdown: string;
}

export function buildInvestorUpdate(
  company: Company,
  product: CompanyProduct,
  tasks: AgentTask[],
  periodLabel = new Date().toISOString().slice(0, 10),
): InvestorUpdateReport {
  const shipped = (product.buildTasks ?? []).filter((t) => t.status === "done");
  const open = (product.buildTasks ?? []).filter((t) => t.status === "open");
  const paidOrders = (product.orders ?? []).filter((o) => o.status === "paid" || o.status === "mock_paid");
  const orderRevUsd = paidOrders.reduce((s, o) => s + o.amountCents, 0) / 100;
  const ledgerRevUsd = (company.ledger ?? [])
    .filter((e) => e.kind === "revenue")
    .reduce((s, e) => s + e.amount, 0);
  const paidRevenueUsd = Number(Math.max(orderRevUsd, ledgerRevUsd).toFixed(2));
  const completedAgentRuns = tasks.filter((t) => t.status === "done").length;

  const markdown = [
    `# ${company.name} — Progress Update (${periodLabel})`,
    "",
    "## Highlights",
    `- **Waitlist:** ${product.waitlist.length} signups`,
    `- **Customers:** ${product.customers.length} accounts · **Paid orders:** ${paidOrders.length} ($${paidRevenueUsd})`,
    `- **Product velocity:** ${shipped.length} shipped build tasks (${open.length} queued)`,
    `- **Autonomous agent runs completed:** ${completedAgentRuns}`,
    "",
    "## Recently Shipped",
    ...(shipped.length
      ? shipped.slice(0, 6).map((t) => `- **${t.title}** (${t.area})`)
      : ["- Initial product stack provisioned (/c/" + company.slug + ")"]),
    "",
    "## Up Next",
    ...(open.length
      ? open.slice(0, 4).map((t) => `- ${t.title}`)
      : ["- Expand outreach to target customers and convert waitlist leads"]),
  ].join("\n");

  return {
    periodLabel,
    shippedCount: shipped.length,
    openBacklogCount: open.length,
    waitlistTotal: product.waitlist.length,
    paidRevenueUsd,
    markdown,
  };
}

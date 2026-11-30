import type { AgentTask, Company, CompanyDocument } from "@/lib/nightshift/types";
import type { CompanyProduct } from "@/lib/nightshift/product/types";
import { evaluateCompanySuite } from "@/lib/nightshift/intelligence/evaluator";

/**
 * Executive morning & evening briefing generator combining company KPIs,
 * agent activity, inbox queue, ledger cashflow, and deliverable health.
 */

export interface ExecutiveDigest {
  companyName: string;
  slug: string;
  period: "morning" | "evening";
  dateLabel: string;
  headline: string;
  metrics: {
    waitlistCount: number;
    paidOrdersCount: number;
    revenueUsd: number;
    expensesUsd: number;
    netUsd: number;
    leadsWaiting: number;
    inboxDraftsWaiting: number;
    qualityScore: number;
    completedTasks24h: number;
    failedTasks24h: number;
  };
  markdown: string;
  actionItems: string[];
}

export function buildExecutiveDigest(input: {
  company: Company;
  product?: CompanyProduct | null;
  docs: CompanyDocument[];
  tasks: AgentTask[];
  period: "morning" | "evening";
  now?: Date;
}): ExecutiveDigest {
  const now = input.now ?? new Date();
  const dateLabel = now.toISOString().slice(0, 10);
  const cutoff24h = now.getTime() - 86_400_000;

  const recentTasks = input.tasks.filter((t) => Date.parse(t.startedAt) >= cutoff24h);
  const completedTasks24h = recentTasks.filter((t) => t.status === "done").length;
  const failedTasks24h = recentTasks.filter((t) => t.status === "failed").length;

  const revenueUsd = (input.company.ledger ?? [])
    .filter((e) => e.kind === "revenue")
    .reduce((s, e) => s + e.amount, 0);
  const expensesUsd = (input.company.ledger ?? [])
    .filter((e) => e.kind === "expense")
    .reduce((s, e) => s + e.amount, 0);
  const netUsd = Number((revenueUsd - expensesUsd).toFixed(2));

  const waitlistCount = input.product?.waitlist.length ?? 0;
  const paidOrdersCount = (input.product?.orders ?? []).filter(
    (o) => o.status === "paid" || o.status === "mock_paid",
  ).length;
  const leadsWaiting = (input.company.leads ?? []).filter((l) => !l.contactedAt).length;
  const inboxDraftsWaiting = (input.company.inbox ?? []).filter((m) => m.draftReply && !m.sentAt).length;

  const suite = evaluateCompanySuite(input.company, input.docs);
  const actionItems: string[] = [];

  if (leadsWaiting > 0) {
    actionItems.push(`Send or review outreach for ${leadsWaiting} uncontacted lead(s) in Workspace.`);
  }
  if (inboxDraftsWaiting > 0) {
    actionItems.push(`Approve and send ${inboxDraftsWaiting} drafted customer support repl(ies).`);
  }
  if (failedTasks24h > 0) {
    actionItems.push(`Inspect ${failedTasks24h} failed agent task(s) from the last 24 hours in Activity.`);
  }
  if (suite.topPriorities[0]) {
    actionItems.push(suite.topPriorities[0]);
  }
  if (!actionItems.length) {
    actionItems.push(`Share /c/${input.company.slug} with 5 target prospects today to grow waitlist velocity.`);
  }

  const headline =
    input.period === "morning"
      ? `${input.company.name} morning brief (${dateLabel}) — ${completedTasks24h} agent runs, $${netUsd} net`
      : `${input.company.name} evening recap (${dateLabel}) — ${waitlistCount} waitlist, ${paidOrdersCount} paid`;

  const markdown = [
    `# ${headline}`,
    "",
    "## Snapshot",
    `- **Waitlist:** ${waitlistCount} · **Paid orders:** ${paidOrdersCount}`,
    `- **Cashflow:** $${revenueUsd.toFixed(2)} revenue − $${expensesUsd.toFixed(2)} expenses = **$${netUsd.toFixed(2)} net**`,
    `- **Agent ops (24h):** ${completedTasks24h} completed, ${failedTasks24h} failed`,
    `- **Deliverable quality score:** ${suite.overallScore}/100 (${suite.overallGrade})`,
    "",
    "## Needs founder attention",
    ...actionItems.map((a, idx) => `${idx + 1}. ${a}`),
  ].join("\n");

  return {
    companyName: input.company.name,
    slug: input.company.slug,
    period: input.period,
    dateLabel,
    headline,
    metrics: {
      waitlistCount,
      paidOrdersCount,
      revenueUsd,
      expensesUsd,
      netUsd,
      leadsWaiting,
      inboxDraftsWaiting,
      qualityScore: suite.overallScore,
      completedTasks24h,
      failedTasks24h,
    },
    markdown,
    actionItems,
  };
}

import type { Company } from "@/lib/nightshift/types";

/**
 * Outbound sequence funnel analytics and social/email channel attribution.
 */

export interface OutreachFunnelMetrics {
  totalLeads: number;
  waitlistLeads: number;
  outboundLeads: number;
  step0Waiting: number;
  step1Sent: number;
  step2Sent: number;
  step3Sent: number;
  contactedPct: number;
  deliveredEmails: number;
  outboxMockEmails: number;
}

export function computeOutreachFunnel(company: Pick<Company, "leads" | "sent">): OutreachFunnelMetrics {
  const leads = company.leads ?? [];
  const waitlistLeads = leads.filter((l) => l.source === "waitlist").length;
  const outbound = leads.filter((l) => l.source !== "waitlist");

  let step0 = 0;
  let step1 = 0;
  let step2 = 0;
  let step3 = 0;

  for (const lead of outbound) {
    const step = lead.sequenceStep ?? (lead.contactedAt ? 1 : 0);
    if (step <= 0) step0++;
    else if (step === 1) step1++;
    else if (step === 2) step2++;
    else step3++;
  }

  const contacted = step1 + step2 + step3;
  const contactedPct = outbound.length > 0 ? Math.round((contacted / outbound.length) * 100) : 0;

  const sent = company.sent ?? [];
  const deliveredEmails = sent.filter((e) => e.delivered).length;
  const outboxMockEmails = sent.filter((e) => !e.delivered).length;

  return {
    totalLeads: leads.length,
    waitlistLeads,
    outboundLeads: outbound.length,
    step0Waiting: step0,
    step1Sent: step1,
    step2Sent: step2,
    step3Sent: step3,
    contactedPct,
    deliveredEmails,
    outboxMockEmails,
  };
}

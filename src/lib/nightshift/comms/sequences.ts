import type { Company, Lead } from "@/lib/nightshift/types";
import { auditOutgoingEmail } from "@/lib/nightshift/intelligence/guardrails";

/**
 * Multi-step outbound email sequence planner: merge-tag interpolation,
 * cadence delay calculation, send-window checks, and guardrail validation.
 */

export interface SequenceStepTemplate {
  stepNumber: 1 | 2 | 3;
  delayDaysAfterPrev: number;
  subjectTemplate: string;
  bodyTemplate: string;
}

export interface SequenceSendCandidate {
  lead: Lead;
  nextStep: 1 | 2 | 3;
  subject: string;
  body: string;
  allowed: boolean;
  warnings: string[];
}

export const DEFAULT_OUTREACH_SEQUENCE: SequenceStepTemplate[] = [
  {
    stepNumber: 1,
    delayDaysAfterPrev: 0,
    subjectTemplate: "Quick question for {{lead.company}} about {{company.name}}",
    bodyTemplate: [
      "Hi {{lead.firstName}},",
      "",
      "I noticed {{lead.company}} works with {{company.targetCustomer}} and wanted to share what we're building at {{company.name}}: {{company.oneLiner}}.",
      "",
      "If solving that is on your radar this quarter, happy to send a quick 2-minute walkthrough or set you up on {{company.siteUrl}}.",
      "",
      "Best,",
      "{{company.name}} Team",
    ].join("\n"),
  },
  {
    stepNumber: 2,
    delayDaysAfterPrev: 3,
    subjectTemplate: "Re: {{lead.company}} + {{company.name}}",
    bodyTemplate: [
      "Hi {{lead.firstName}},",
      "",
      "Floating this back up in case my earlier note got buried. Teams like {{lead.company}} typically start with a small pilot on {{company.appUrl}} before rolling out wider.",
      "",
      "Worth a quick look this week?",
      "",
      "Best,",
      "{{company.name}} Team",
    ].join("\n"),
  },
  {
    stepNumber: 3,
    delayDaysAfterPrev: 5,
    subjectTemplate: "Closing the loop — {{company.name}}",
    bodyTemplate: [
      "Hi {{lead.firstName}},",
      "",
      "Last note from me so I don't clutter your inbox. Whenever you're ready to explore {{company.name}}, you can try it directly at {{company.siteUrl}}.",
      "",
      "Wishing you and {{lead.company}} a great week,",
      "{{company.name}} Team",
    ].join("\n"),
  },
];

export function interpolateOutreachTemplate(
  template: string,
  company: Pick<Company, "name" | "slug" | "idea" | "targetCustomer">,
  lead: Pick<Lead, "name" | "email" | "company">,
  baseUrl = "https://nightshift.local",
): string {
  const firstName = lead.name.trim().split(/\s+/)[0] || "there";
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const tokens: Record<string, string> = {
    "lead.name": lead.name.trim() || "there",
    "lead.firstName": firstName,
    "lead.email": lead.email,
    "lead.company": lead.company.trim() || "your team",
    "company.name": company.name,
    "company.slug": company.slug,
    "company.oneLiner": company.idea.split(/[.!?]/)[0]?.trim() || company.idea.slice(0, 120),
    "company.targetCustomer": company.targetCustomer || "teams like yours",
    "company.siteUrl": `${cleanBase}/c/${company.slug}`,
    "company.appUrl": `${cleanBase}/c/${company.slug}/app`,
  };

  return template.replace(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g, (_, key: string) => tokens[key] ?? "");
}

/** Check whether a UTC timestamp falls inside Mon–Fri 08:00–17:59 in the given IANA timezone. */
export function isBusinessSendWindow(timezone: string, now = new Date()): boolean {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone || "UTC",
      weekday: "short",
      hour: "2-digit",
      hour12: false,
    }).formatToParts(now);
    const weekday = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
    const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "12");
    if (weekday === "Sat" || weekday === "Sun") return false;
    return hour >= 8 && hour < 18;
  } catch {
    return true;
  }
}

/** Select leads eligible for their next outreach step and validate every email via guardrails. */
export function planOutreachBatch(input: {
  company: Company;
  baseUrl?: string;
  suppressionList?: string[];
  batchLimit?: number;
  nowMs?: number;
}): SequenceSendCandidate[] {
  const nowMs = input.nowMs ?? Date.now();
  const limit = input.batchLimit ?? 8;
  const candidates: SequenceSendCandidate[] = [];

  for (const lead of input.company.leads ?? []) {
    if (candidates.length >= limit) break;
    if (lead.source === "waitlist") continue;

    const currentStep = lead.sequenceStep ?? (lead.contactedAt ? 1 : 0);
    if (currentStep >= 3) continue;

    const nextStep = (currentStep + 1) as 1 | 2 | 3;
    const tpl = DEFAULT_OUTREACH_SEQUENCE.find((s) => s.stepNumber === nextStep);
    if (!tpl) continue;

    const lastSentAt = lead.lastEmailedAt ?? lead.contactedAt;
    if (lastSentAt && tpl.delayDaysAfterPrev > 0) {
      const elapsedDays = (nowMs - Date.parse(lastSentAt)) / 86_400_000;
      if (elapsedDays < tpl.delayDaysAfterPrev) continue;
    }

    const rawSubject = interpolateOutreachTemplate(tpl.subjectTemplate, input.company, lead, input.baseUrl);
    const rawBody = interpolateOutreachTemplate(tpl.bodyTemplate, input.company, lead, input.baseUrl);
    const audit = auditOutgoingEmail({
      to: lead.email,
      subject: rawSubject,
      body: rawBody,
      suppressionList: input.suppressionList,
      requireUnsubscribe: true,
    });

    candidates.push({
      lead,
      nextStep,
      subject: audit.sanitizedSubject,
      body: audit.sanitizedBody,
      allowed: audit.allowed,
      warnings: audit.findings.map((f) => f.message),
    });
  }

  return candidates;
}

import { nightshift } from "@/lib/nightshift/store";
import { productStore } from "@/lib/nightshift/product/store";
import { connectionsFor, deliverAndRecord, mailDeliveryMode } from "@/lib/nightshift/deliver";
import { newId } from "@/lib/nightshift/ids";
import type { Company, Lead } from "@/lib/nightshift/types";

export type SequenceEmail = { step: number; subject: string; body: string };

const MAX_OUTREACH_PER_RUN = 8;
/** Wait this long after email N before sending N+1. */
export const FOLLOWUP_GAP_MS = 2 * 86_400_000;

function codeBlocks(markdown: string): string[] {
  return [...markdown.matchAll(/```[a-z]*\n([\s\S]*?)```/g)].map((m) => m[1].trim()).filter(Boolean);
}

export function parseSequence(output: string, kind: "email" | "waitlist"): SequenceEmail[] {
  const found: SequenceEmail[] = [];
  const label = kind === "waitlist" ? "Waitlist" : "Email";
  const re = new RegExp(`###\\s*${label}\\s*(\\d+)\\s*:\\s*([^\\n]+)\\s*\`\`\`(?:[a-z]*)\\n([\\s\\S]*?)\`\`\``, "gi");
  for (const m of output.matchAll(re)) {
    found.push({ step: Number(m[1]), subject: m[2].trim(), body: m[3].trim() });
  }
  if (kind === "email" && !found.length) {
    const bodies = codeBlocks(output);
    if (bodies[0]) found.push({ step: 1, subject: "Quick question", body: bodies[0] });
  }
  return found.sort((a, b) => a.step - b.step);
}

export function fillLeadTemplate(body: string, lead: { name: string; company: string }) {
  return body
    .replace(/\{\{\s*name\s*\}\}/gi, lead.name || "there")
    .replace(/\{\{\s*company\s*\}\}/gi, lead.company || "your business");
}

export function scrubOutreachBody(text: string, companyName: string) {
  return text
    .replace(/^\s*Subject:\s*.+\n+/i, "")
    .replace(/\[Your Name\]/gi, companyName)
    .replace(/\[Your Company\]/gi, companyName)
    .replace(/\[Company Name\]/gi, companyName)
    .replace(/\[Founder Name\]/gi, companyName)
    .replace(/\[Name\]/gi, companyName)
    .replace(/^[ \t]*Your Name[ \t]*$/gim, companyName)
    .replace(/\bTODO\b/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function leadStep(lead: { contactedAt?: string; sequenceStep?: number }) {
  return lead.sequenceStep ?? (lead.contactedAt ? 1 : 0);
}

export function followUpDue(lead: { contactedAt?: string; lastEmailedAt?: string; sequenceStep?: number }, now: number): 2 | 3 | null {
  const step = leadStep(lead);
  const last = Date.parse(lead.lastEmailedAt ?? lead.contactedAt ?? "");
  if (!Number.isFinite(last)) return null;
  if (step === 1 && now - last >= FOLLOWUP_GAP_MS) return 2;
  if (step === 2 && now - last >= FOLLOWUP_GAP_MS) return 3;
  return null;
}

export function defaultWaitlistWelcome(company: Pick<Company, "name" | "idea" | "targetCustomer" | "slug">): SequenceEmail {
  return {
    step: 1,
    subject: `You're on the list for ${company.name}`,
    body: `Hi {{name}},

You're on the waitlist for ${company.name}. We built it for ${company.targetCustomer || "people like you"}: ${company.idea}

The live product is at /c/${company.slug}. Reply to this email if you want early access or have a question — we read every reply.

${company.name}`,
  };
}

export async function loadSequences(companyId: string, raw?: string): Promise<{ cold: SequenceEmail[]; waitlist: SequenceEmail[] }> {
  const text = raw ?? (await nightshift.latestDocument(companyId, "outreach_sequence"))?.content ?? "";
  return { cold: parseSequence(text, "email"), waitlist: parseSequence(text, "waitlist") };
}

/** Copy opted-in waitlist signups onto the outreach list so they get the marketing sequence. */
export async function syncWaitlistIntoLeads(companyId: string): Promise<number> {
  const company = await nightshift.getCompany(companyId);
  if (!company) return 0;
  const product = await productStore.get(company.slug);
  if (!product?.waitlist.length) return 0;
  let added = 0;
  await nightshift.mutateCompany(companyId, (c) => {
    const known = new Set(c.leads.map((l) => l.email.toLowerCase()));
    const waitlistEmails = new Set(product.waitlist.map((w) => w.email.toLowerCase()));
    for (const lead of c.leads) {
      if (!lead.source && waitlistEmails.has(lead.email.toLowerCase())) lead.source = "waitlist";
    }
    for (const signup of product.waitlist) {
      const email = signup.email.toLowerCase();
      if (known.has(email)) continue;
      known.add(email);
      c.leads.push({
        id: newId(),
        name: signup.name.trim() || signup.email.split("@")[0],
        email: signup.email,
        company: "",
        source: "waitlist",
      });
      added += 1;
    }
  });
  return added;
}

function emailsForLead(lead: Lead, sequences: { cold: SequenceEmail[]; waitlist: SequenceEmail[] }, company: Company): SequenceEmail[] {
  if (lead.source === "waitlist") {
    const waitlist = sequences.waitlist.length ? sequences.waitlist : [defaultWaitlistWelcome(company)];
    return waitlist;
  }
  return sequences.cold;
}

async function sendOne(company: Company, lead: Lead, tmpl: SequenceEmail, step: number) {
  const body = scrubOutreachBody(fillLeadTemplate(tmpl.body, lead), company.name);
  await deliverAndRecord(company.id, company.userId, {
    to: lead.email,
    subject: tmpl.subject,
    text: body,
    fromName: company.name,
  });
  await nightshift.mutateCompany(company.id, (c) => {
    const l = c.leads.find((x) => x.id === lead.id);
    if (l) {
      const ts = new Date().toISOString();
      l.contactedAt = l.contactedAt ?? ts;
      l.lastEmailedAt = ts;
      l.lastSubject = tmpl.subject;
      l.sequenceStep = step;
      l.source = l.source ?? lead.source;
    }
  });
}

export async function sendMarketingRound(
  companyId: string,
  opts?: { waitlistOnly?: boolean; output?: string; max?: number },
): Promise<{ sent: number; skipped: number; mode: string; reason?: string }> {
  await syncWaitlistIntoLeads(companyId);
  const company = await nightshift.getCompany(companyId);
  if (!company) return { sent: 0, skipped: 0, mode: "outbox", reason: "Company not found." };
  const sequences = await loadSequences(companyId, opts?.output);
  const cfg = await connectionsFor(company.userId);
  const mode = mailDeliveryMode(cfg);
  const now = Date.now();
  const waitlistEmails = new Set(
    ((await productStore.get(company.slug))?.waitlist ?? []).map((w) => w.email.toLowerCase()),
  );
  const leads = opts?.waitlistOnly
    ? company.leads.filter((l) => l.source === "waitlist" || waitlistEmails.has(l.email.toLowerCase()))
    : company.leads;
  const newcomers = leads.filter((l) => leadStep(l) === 0);
  const followUps = leads.filter((l) => followUpDue(l, now));
  const queue = [
    ...newcomers.map((lead) => ({ lead, step: 1 as const })),
    ...followUps.map((lead) => ({ lead, step: followUpDue(lead, now)! })),
  ].slice(0, opts?.max ?? MAX_OUTREACH_PER_RUN);

  if (!queue.length) {
    return {
      sent: 0,
      skipped: leads.length,
      mode,
      reason: opts?.waitlistOnly
        ? leads.length
          ? "Everyone on the waitlist has already been emailed. Follow-ups go out 2 days later."
          : "No waitlist signups yet. Share the public site so people can join."
        : "No new leads or due follow-ups. Share the public site, or paste a list in Workspace.",
    };
  }

  let sent = 0;
  let skipped = 0;
  for (const { lead, step } of queue) {
    const tagged =
      lead.source === "waitlist" || waitlistEmails.has(lead.email.toLowerCase())
        ? { ...lead, source: "waitlist" as const }
        : lead;
    const emails = emailsForLead(tagged, sequences, company);
    const tmpl = emails.find((e) => e.step === step) ?? (step === 1 ? emails[0] : undefined);
    if (!tmpl) {
      skipped += 1;
      continue;
    }
    try {
      await sendOne(company, tagged, tmpl, step);
      sent += 1;
    } catch (err) {
      skipped += 1;
      console.error(`[nightshift] marketing email to ${lead.email} failed:`, err);
    }
  }
  return { sent, skipped, mode, reason: sent ? undefined : skipped ? "Sequence is missing an email body for these leads." : undefined };
}

/** Email 1 of the waitlist sequence as soon as someone opts in on the public site. */
export async function sendWaitlistWelcome(companyId: string, signup: { email: string; name: string }) {
  await syncWaitlistIntoLeads(companyId);
  const company = await nightshift.getCompany(companyId);
  if (!company) return;
  const lead = company.leads.find((l) => l.email.toLowerCase() === signup.email.toLowerCase());
  if (!lead || leadStep(lead) > 0) return;
  const sequences = await loadSequences(companyId);
  const emails = emailsForLead({ ...lead, source: "waitlist" }, sequences, company);
  const tmpl = emails.find((e) => e.step === 1) ?? emails[0];
  if (!tmpl) return;
  try {
    await sendOne(company, { ...lead, source: "waitlist" }, tmpl, 1);
  } catch (err) {
    console.error(`[nightshift] waitlist welcome to ${signup.email} failed:`, err);
  }
}

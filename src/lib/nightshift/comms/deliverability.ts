/**
 * Outbound email deliverability scoring, DNS record checklist generator (SPF/DKIM/DMARC),
 * and gradual sending warm-up schedule planner.
 */

export interface WarmupDay {
  day: number;
  maxEmails: number;
  recommendedDelaySec: number;
  focus: string;
}

export interface SubjectScoreReport {
  subject: string;
  score: number;
  length: number;
  wordCount: number;
  warnings: string[];
}

export interface DomainDnsChecklist {
  domain: string;
  spfRecord: string;
  dmarcRecord: string;
  dkimHint: string;
  notes: string[];
}

const SPAM_WORDS = [
  "free",
  "guarantee",
  "urgent",
  "act now",
  "winner",
  "cash",
  "100%",
  "risk-free",
  "click below",
  "limited time",
];

/** Generate a 21-day cold/transactional domain warm-up schedule. */
export function buildWarmupSchedule(targetDailyVolume = 100): WarmupDay[] {
  const cap = Math.max(10, Math.min(2000, targetDailyVolume));
  const days: WarmupDay[] = [];

  for (let day = 1; day <= 21; day++) {
    const progress = day / 21;
    const curved = Math.pow(progress, 1.45);
    const maxEmails = Math.max(5, Math.min(cap, Math.round(5 + (cap - 5) * curved)));
    const focus =
      day <= 5
        ? "Warmest waitlist signups & internal test inboxes"
        : day <= 12
          ? "Engaged leads with verified corporate domains"
          : "Full sequence rollout with automated bounce monitoring";

    days.push({
      day,
      maxEmails,
      recommendedDelaySec: day <= 7 ? 90 : day <= 14 ? 45 : 20,
      focus,
    });
  }
  return days;
}

/** Score an email subject line for clarity, length, and spam-filter safety. */
export function scoreEmailSubject(subject: string): SubjectScoreReport {
  const clean = subject.trim();
  const warnings: string[] = [];
  let score = 100;

  if (clean.length < 10) {
    score -= 25;
    warnings.push("Subject is very short (< 10 chars) and may look generic.");
  } else if (clean.length > 65) {
    score -= 15;
    warnings.push("Subject exceeds 65 chars and will truncate on mobile inboxes.");
  }

  const upperChars = (clean.match(/[A-Z]/g) ?? []).length;
  const letterChars = (clean.match(/[A-Za-z]/g) ?? []).length;
  if (letterChars >= 6 && upperChars / letterChars > 0.45) {
    score -= 20;
    warnings.push("Excessive capitalization triggers spam heuristics.");
  }

  if (/[!?]{2,}/.test(clean)) {
    score -= 15;
    warnings.push("Avoid repeated punctuation like '!!' or '??'.");
  }

  const lower = clean.toLowerCase();
  for (const word of SPAM_WORDS) {
    if (lower.includes(word)) {
      score -= 12;
      warnings.push(`Contains spam-prone phrase "${word}".`);
    }
  }

  const words = clean ? clean.split(/\s+/).length : 0;
  return {
    subject: clean,
    score: Math.max(0, Math.min(100, score)),
    length: clean.length,
    wordCount: words,
    warnings,
  };
}

/** Generate recommended SPF, DMARC, and DKIM DNS records for a sender domain. */
export function buildDnsChecklist(fromEmail: string, provider: "resend" | "smtp" = "resend"): DomainDnsChecklist {
  const domain = fromEmail.includes("@") ? fromEmail.split("@")[1]!.trim().toLowerCase() : "yourdomain.com";
  const spfInclude = provider === "resend" ? "include:amazonses.com" : "include:_spf.your-smtp-host.com";

  return {
    domain,
    spfRecord: `v=spf1 ${spfInclude} ~all`,
    dmarcRecord: `v=DMARC1; p=quarantine; rua=mailto:dmarc@${domain}; pct=100`,
    dkimHint:
      provider === "resend"
        ? "Add the 3 CNAME/TXT DKIM records generated in Resend → Domains."
        : "Enable 2048-bit DKIM signing in your SMTP provider and publish the selector TXT record.",
    notes: [
      `Send cold outreach from a subdomain (e.g. mail.${domain}) to protect your root domain reputation.`,
      "Keep bounce rate under 2% and always include a one-click or reply-stop opt-out.",
    ],
  };
}

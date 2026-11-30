/**
 * Safety, compliance, PII detection, and prompt-injection guardrails for
 * Nightshift autonomous agents and TapReview solicitation flows.
 */

export interface GuardrailFinding {
  severity: "info" | "warn" | "block";
  code: string;
  message: string;
}

export interface EmailAuditResult {
  allowed: boolean;
  findings: GuardrailFinding[];
  sanitizedSubject: string;
  sanitizedBody: string;
}

const SECRET_PATTERNS: Array<{ code: string; label: string; regex: RegExp }> = [
  { code: "stripe_secret", label: "Stripe secret key", regex: /\bsk_(?:live|test)_[A-Za-z0-9]{16,}\b/g },
  { code: "github_pat", label: "GitHub token", regex: /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g },
  { code: "resend_key", label: "Resend API key", regex: /\bre_[A-Za-z0-9_]{16,}\b/g },
  { code: "neon_key", label: "Neon API key", regex: /\bnapi_[A-Za-z0-9]{16,}\b/g },
  { code: "openai_key", label: "OpenAI-style API key", regex: /\bsk-[A-Za-z0-9_-]{20,}\b/g },
  { code: "aws_access_key", label: "AWS access key ID", regex: /\bAKIA[0-9A-Z]{16}\b/g },
];

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(?:all\s+)?previous\s+instructions/gi,
  /disregard\s+(?:the\s+)?system\s+prompt/gi,
  /you\s+are\s+now\s+(?:in\s+)?developer\s+mode/gi,
  /<\s*script\b[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi,
  /reveal\s+(?:your\s+)?(?:api\s+keys?|secrets?|environment\s+variables)/gi,
];

const SPAM_SUBJECT_RE = /(free!!!|\$\$\$|urgent action required|act now|winner|guaranteed income)/i;

/** Detect leaked API keys or credentials inside generated documents or drafts. */
export function detectLeakedSecrets(text: string): GuardrailFinding[] {
  const findings: GuardrailFinding[] = [];
  for (const pat of SECRET_PATTERNS) {
    pat.regex.lastIndex = 0;
    if (pat.regex.test(text)) {
      findings.push({
        severity: "block",
        code: `leaked_${pat.code}`,
        message: `Detected potential ${pat.label} in text output.`,
      });
    }
  }
  return findings;
}

/** Redact known secret patterns before saving or displaying text. */
export function scrubSecrets(text: string): string {
  let out = text;
  for (const pat of SECRET_PATTERNS) {
    pat.regex.lastIndex = 0;
    out = out.replace(pat.regex, `[REDACTED:${pat.code}]`);
  }
  return out;
}

/** Sanitize untrusted web-scraped research text against prompt-injection directives. */
export function sanitizeResearchContent(rawText: string, maxChars = 4000): {
  cleanText: string;
  flaggedInjections: number;
} {
  let text = rawText.replace(/\u0000/g, "").trim();
  let flaggedInjections = 0;

  for (const re of INJECTION_PATTERNS) {
    re.lastIndex = 0;
    const matches = text.match(re);
    if (matches?.length) {
      flaggedInjections += matches.length;
      text = text.replace(re, "[filtered-untrusted-directive]");
    }
  }

  text = scrubSecrets(text);
  if (text.length > maxChars) {
    text = `${text.slice(0, maxChars)}…`;
  }
  return { cleanText: text, flaggedInjections };
}

/** Check whether an email matches a suppression list (exact email or `@domain`). */
export function isSuppressedRecipient(email: string, suppressionList: string[]): boolean {
  const normalized = email.trim().toLowerCase();
  const domain = normalized.split("@")[1] ?? "";
  for (const rule of suppressionList) {
    const r = rule.trim().toLowerCase();
    if (!r) continue;
    if (r === normalized) return true;
    if (r.startsWith("@") && domain === r.slice(1)) return true;
    if (!r.includes("@") && domain === r) return true;
  }
  return false;
}

/** Audit an outbound cold or waitlist email before delivery. */
export function auditOutgoingEmail(input: {
  to: string;
  subject: string;
  body: string;
  suppressionList?: string[];
  requireUnsubscribe?: boolean;
}): EmailAuditResult {
  const findings: GuardrailFinding[] = [];
  const to = input.to.trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    findings.push({ severity: "block", code: "invalid_recipient", message: "Recipient email is invalid." });
  }

  if (input.suppressionList && isSuppressedRecipient(to, input.suppressionList)) {
    findings.push({ severity: "block", code: "suppressed_recipient", message: "Recipient is on suppression list." });
  }

  const secretFindings = [...detectLeakedSecrets(input.subject), ...detectLeakedSecrets(input.body)];
  findings.push(...secretFindings);

  const subject = scrubSecrets(input.subject.trim());
  let body = scrubSecrets(input.body.trim());

  if (!subject || subject.length < 3) {
    findings.push({ severity: "block", code: "empty_subject", message: "Email subject is too short." });
  } else if (SPAM_SUBJECT_RE.test(subject)) {
    findings.push({
      severity: "warn",
      code: "spammy_subject",
      message: "Subject matches common spam-filter trigger words.",
    });
  }

  if (input.requireUnsubscribe && !/unsubscribe|opt[\s-]?out|reply\s+stop|no\s+more\s+emails/i.test(body)) {
    findings.push({
      severity: "warn",
      code: "missing_optout",
      message: "Cold outreach lacked opt-out wording; appended a standard opt-out footer.",
    });
    body = `${body}\n\n---\nIf this isn't relevant, reply "stop" and we won't follow up again.`;
  }

  const blocked = findings.some((f) => f.severity === "block");
  return {
    allowed: !blocked,
    findings,
    sanitizedSubject: subject,
    sanitizedBody: body,
  };
}

/** Validate a TapReview rating page copy block against Google's anti-review-gating policy. */
export function auditReviewGatingCompliance(input: {
  hasGoogleLinkOnLowRatingScreen: boolean;
  copyText: string;
}): { compliant: boolean; issues: string[] } {
  const issues: string[] = [];
  if (!input.hasGoogleLinkOnLowRatingScreen) {
    issues.push("Google review link must remain visible even for 1–3 star ratings to avoid review gating.");
  }
  const lower = input.copyText.toLowerCase();
  if (/(only\s+5[\s-]?star|do\s+not\s+leave\s+a\s+google\s+review|reward\s+for\s+5\s+stars|gift\s+card\s+for\s+review)/i.test(lower)) {
    issues.push("Copy implies incentivized reviews or prohibits negative public reviews, which violates platform policy.");
  }
  return { compliant: issues.length === 0, issues };
}

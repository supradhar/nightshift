import type { Company, CompanyDocument, DocumentKind } from "@/lib/nightshift/types";

/**
 * Deterministic quality evaluator for Nightshift agent deliverables.
 * Checks markdown structure, domain completeness, citation density,
 * spam triggers, and cross-document consistency.
 */

export interface RubricCheck {
  id: string;
  label: string;
  passed: boolean;
  weight: number;
  detail: string;
}

export interface DocumentEvaluation {
  docId: string;
  kind: DocumentKind;
  title: string;
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
  wordCount: number;
  headingCount: number;
  bulletCount: number;
  linkCount: number;
  checks: RubricCheck[];
  recommendations: string[];
}

export interface SuiteEvaluation {
  companyId: string;
  overallScore: number;
  overallGrade: "A" | "B" | "C" | "D" | "F";
  coverageRatio: number;
  documentsEvaluated: number;
  missingKinds: DocumentKind[];
  evaluations: DocumentEvaluation[];
  topPriorities: string[];
}

const EXPECTED_CORE_KINDS: DocumentKind[] = [
  "mission",
  "market_research",
  "competitor_research",
  "content_calendar",
  "outreach_sequence",
  "support_playbook",
  "finance_report",
  "morning_plan",
];

const SPAM_PHRASES = [
  "guaranteed results",
  "act now",
  "limited time offer",
  "100% free",
  "click here immediately",
  "make money fast",
  "no obligation",
];

function scoreToGrade(score: number): "A" | "B" | "C" | "D" | "F" {
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 60) return "D";
  return "F";
}

function countMatches(text: string, re: RegExp): number {
  const m = text.match(re);
  return m ? m.length : 0;
}

function makeCheck(id: string, label: string, passed: boolean, weight: number, detail: string): RubricCheck {
  return { id, label, passed, weight, detail };
}

function domainChecksFor(doc: CompanyDocument, company: Company): RubricCheck[] {
  const lower = doc.content.toLowerCase();
  const checks: RubricCheck[] = [];

  switch (doc.kind) {
    case "mission": {
      checks.push(
        makeCheck(
          "mission_customer",
          "Names target customer",
          !company.targetCustomer || lower.includes(company.targetCustomer.toLowerCase().slice(0, 12)) || lower.includes("customer"),
          15,
          "Mission should explicitly ground itself in the target customer segment.",
        ),
        makeCheck(
          "mission_metrics",
          "Defines concrete metrics & risks",
          (lower.includes("metric") || lower.includes("kpi")) && lower.includes("risk"),
          15,
          "Strategy needs measurable metrics and explicit risk mitigations.",
        ),
      );
      break;
    }
    case "market_research":
    case "competitor_research": {
      const urls = countMatches(doc.content, /https?:\/\/[^\s)]+/g);
      checks.push(
        makeCheck(
          "research_citations",
          "Includes external source URLs",
          urls >= 2,
          20,
          urls >= 2 ? `Found ${urls} cited URLs.` : "Add at least 2 real source URLs or mark gaps explicitly.",
        ),
        makeCheck(
          "research_assumptions",
          "Distinguishes verified facts from assumptions",
          lower.includes("assumption") || lower.includes("source") || lower.includes("verified"),
          10,
          "Label unverified estimates as assumptions.",
        ),
      );
      break;
    }
    case "outreach_sequence": {
      const spamHits = SPAM_PHRASES.filter((p) => lower.includes(p));
      const hasSubject = lower.includes("subject:");
      const hasUnsub = lower.includes("unsubscribe") || lower.includes("opt-out") || lower.includes("reply stop");
      checks.push(
        makeCheck(
          "outreach_subject",
          "Includes clear subject lines",
          hasSubject,
          10,
          hasSubject ? "Subject lines detected." : "Include explicit 'Subject:' lines for each sequence step.",
        ),
        makeCheck(
          "outreach_spam",
          "Free of common spam trigger phrases",
          spamHits.length === 0,
          10,
          spamHits.length === 0 ? "No spam trigger phrases found." : `Remove spam-like wording: ${spamHits.join(", ")}`,
        ),
        makeCheck(
          "outreach_optout",
          "Includes opt-out / unsubscribe guidance",
          hasUnsub,
          10,
          hasUnsub ? "Opt-out language present." : "Include a polite opt-out line in cold outreach sequences.",
        ),
      );
      break;
    }
    case "content_calendar": {
      const hasPlatforms = ["linkedin", "x", "twitter", "instagram"].some((p) => lower.includes(p));
      checks.push(
        makeCheck(
          "social_platforms",
          "Targets specific social channels",
          hasPlatforms,
          15,
          "Specify channel formatting (LinkedIn, X, Instagram) and clear hooks.",
        ),
        makeCheck(
          "social_cta",
          "Includes call-to-action or product link",
          lower.includes(`/c/${company.slug}`) || lower.includes("waitlist") || lower.includes("cta"),
          15,
          "Include a clear CTA pointing readers to the company landing page or waitlist.",
        ),
      );
      break;
    }
    case "support_playbook": {
      checks.push(
        makeCheck(
          "support_triage",
          "Covers escalation & common questions",
          (lower.includes("faq") || lower.includes("question") || lower.includes("reply")) &&
            (lower.includes("escalat") || lower.includes("refund") || lower.includes("bug")),
          30,
          "Support playbooks should include FAQ answers plus escalation/refund rules.",
        ),
      );
      break;
    }
    case "ad_plan": {
      checks.push(
        makeCheck(
          "ads_structure",
          "Specifies channels, budget & targeting",
          (lower.includes("meta") || lower.includes("google")) &&
            (lower.includes("budget") || lower.includes("$")) &&
            lower.includes("target"),
          30,
          "Ad plans must define channel, daily budget, targeting, and creative copy.",
        ),
      );
      break;
    }
    case "finance_report": {
      checks.push(
        makeCheck(
          "finance_numbers",
          "Reports revenue, expenses & net position",
          lower.includes("revenue") && lower.includes("expense") && (lower.includes("net") || lower.includes("runway")),
          30,
          "Finance reports must summarize revenue, expenses, and net cash position.",
        ),
      );
      break;
    }
    default: {
      checks.push(
        makeCheck(
          "general_actionable",
          "Contains concrete next actions",
          lower.includes("next") || lower.includes("action") || lower.includes("step") || lower.includes("today"),
          30,
          "Operational plans should call out explicit next steps.",
        ),
      );
      break;
    }
  }

  return checks;
}

/** Evaluate a single Nightshift document against structural and domain-specific rubrics. */
export function evaluateDocument(doc: CompanyDocument, company: Company): DocumentEvaluation {
  const content = doc.content.trim();
  const words = content ? content.split(/\s+/).length : 0;
  const headingCount = countMatches(content, /^#{1,3}\s+/gm);
  const bulletCount = countMatches(content, /^(?:-|\*|\d+\.)\s+/gm);
  const linkCount = countMatches(content, /https?:\/\/[^\s)]+|\/c\/[a-z0-9-]+/g);

  const checks: RubricCheck[] = [
    makeCheck(
      "has_h1",
      "Starts with a top-level Markdown heading",
      /^#\s+\S/m.test(content),
      15,
      "Documents should begin with a clear '# Title' heading.",
    ),
    makeCheck(
      "has_sections",
      "Structured with multiple section headings",
      headingCount >= 3,
      15,
      `Detected ${headingCount} heading(s); target at least 3 sections.`,
    ),
    makeCheck(
      "has_lists",
      "Uses scannable bullet or numbered lists",
      bulletCount >= 3,
      15,
      `Detected ${bulletCount} list item(s); lists improve operator readability.`,
    ),
    makeCheck(
      "word_budget",
      "Substantive length without excessive bloat",
      words >= 90 && words <= 1800,
      15,
      `Word count is ${words} (recommended 90–1,800 words).`,
    ),
    makeCheck(
      "company_specificity",
      "Tailored to company name or core offer",
      content.toLowerCase().includes(company.name.toLowerCase()) ||
        (company.slug.length > 2 && content.toLowerCase().includes(company.slug.toLowerCase())),
      10,
      "Output should explicitly reference the company rather than generic boilerplate.",
    ),
    ...domainChecksFor(doc, company),
  ];

  const totalWeight = checks.reduce((s, c) => s + c.weight, 0);
  const earned = checks.filter((c) => c.passed).reduce((s, c) => s + c.weight, 0);
  const score = totalWeight > 0 ? Math.round((earned / totalWeight) * 100) : 0;
  const recommendations = checks.filter((c) => !c.passed).map((c) => c.detail);

  return {
    docId: doc.id,
    kind: doc.kind,
    title: doc.title,
    score,
    grade: scoreToGrade(score),
    wordCount: words,
    headingCount,
    bulletCount,
    linkCount,
    checks,
    recommendations,
  };
}

/** Evaluate the latest document set for a company across all expected agent deliverables. */
export function evaluateCompanySuite(company: Company, docs: CompanyDocument[]): SuiteEvaluation {
  const latestByKind = new Map<DocumentKind, CompanyDocument>();
  for (const d of docs) {
    if (!latestByKind.has(d.kind)) latestByKind.set(d.kind, d);
  }

  const evaluations = [...latestByKind.values()].map((d) => evaluateDocument(d, company));
  const missingKinds = EXPECTED_CORE_KINDS.filter((k) => !latestByKind.has(k));
  const coveredCount = EXPECTED_CORE_KINDS.length - missingKinds.length;
  const coverageRatio = Number((coveredCount / EXPECTED_CORE_KINDS.length).toFixed(2));

  const avgScore = evaluations.length
    ? Math.round(evaluations.reduce((s, e) => s + e.score, 0) / evaluations.length)
    : 0;

  // Weight overall score by core coverage so an incomplete company is scored honestly.
  const overallScore = Math.round(avgScore * (0.65 + 0.35 * coverageRatio));

  const topPriorities: string[] = [];
  if (missingKinds.length) {
    topPriorities.push(`Run missing core agents to generate: ${missingKinds.slice(0, 4).join(", ")}.`);
  }
  const weakest = [...evaluations].sort((a, b) => a.score - b.score).slice(0, 3);
  for (const item of weakest) {
    if (item.recommendations[0]) {
      topPriorities.push(`${item.kind} (${item.score}/100): ${item.recommendations[0]}`);
    }
  }

  return {
    companyId: company.id,
    overallScore,
    overallGrade: scoreToGrade(overallScore),
    coverageRatio,
    documentsEvaluated: evaluations.length,
    missingKinds,
    evaluations: evaluations.sort((a, b) => a.score - b.score),
    topPriorities,
  };
}

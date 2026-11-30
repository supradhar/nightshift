import type { AgentKey, Company, DocumentKind } from "@/lib/nightshift/types";
import { classifyCompanyVertical } from "@/lib/nightshift/playbooks/verticals";

/**
 * Versioned prompt contract registry and Markdown section parser for all 9 Nightshift agents.
 */

export interface AgentPromptContract {
  agent: AgentKey;
  version: string;
  targetKind: DocumentKind;
  requiredSections: string[];
  minWords: number;
  maxWords: number;
  systemRole: string;
  buildChecklist: (company: Company) => string[];
}

export const AGENT_CONTRACTS: Record<AgentKey, AgentPromptContract> = {
  ceo: {
    agent: "ceo",
    version: "2026.1",
    targetKind: "mission",
    requiredSections: ["Mission", "Customer and pain", "Offer and price", "30-day goal", "Metrics that matter", "Top risks"],
    minWords: 180,
    maxWords: 750,
    systemRole: "Founding CEO focused on fast revenue validation and disciplined scope.",
    buildChecklist: (c) => [
      `Anchor positioning in ${c.targetCustomer || "the primary buyer persona"}.`,
      "State one concrete 30-day revenue milestone.",
      "Name 3 measurable leading metrics and top 3 execution risks.",
    ],
  },
  research: {
    agent: "research",
    version: "2026.1",
    targetKind: "market_research",
    requiredSections: ["Market demand", "Evidence and sources", "Positioning gaps", "Development queue"],
    minWords: 200,
    maxWords: 900,
    systemRole: "Market researcher citing live web sources and flagging unverified claims.",
    buildChecklist: () => [
      "Cite fetched source URLs directly in the evidence section.",
      "Separate verified observations from assumptions.",
      "Recommend 2–3 concrete product improvements implied by user complaints.",
    ],
  },
  competitors: {
    agent: "competitors",
    version: "2026.1",
    targetKind: "competitor_research",
    requiredSections: ["Direct competitors", "Pricing comparison", "Feature gaps", "Winning wedge"],
    minWords: 180,
    maxWords: 850,
    systemRole: "Competitive intelligence analyst mapping incumbent pricing and UX gaps.",
    buildChecklist: () => [
      "Compare at least 3 alternatives with transparent pricing tiers.",
      "Highlight concrete switching friction and our fastest differentiation wedge.",
    ],
  },
  social: {
    agent: "social",
    version: "2026.1",
    targetKind: "content_calendar",
    requiredSections: ["Content pillars", "X posts", "LinkedIn posts", "Call to action"],
    minWords: 150,
    maxWords: 800,
    systemRole: "Organic social operator writing high-signal, non-hype founder posts.",
    buildChecklist: (c) => [
      "Include ready-to-publish drafts for X (<= 280 chars) and LinkedIn.",
      `Point CTAs to /c/${c.slug}.`,
    ],
  },
  outreach: {
    agent: "outreach",
    version: "2026.1",
    targetKind: "outreach_sequence",
    requiredSections: ["Target segment", "Email 1", "Email 2", "Email 3"],
    minWords: 160,
    maxWords: 750,
    systemRole: "B2B outbound specialist writing concise, compliant, personalized emails.",
    buildChecklist: () => [
      "Keep each cold email under 120 words with a clear Subject: line.",
      "Include an explicit opt-out line in every sequence.",
    ],
  },
  support: {
    agent: "support",
    version: "2026.1",
    targetKind: "support_playbook",
    requiredSections: ["Top FAQs", "Escalation rules", "Refund policy", "Draft replies"],
    minWords: 140,
    maxWords: 700,
    systemRole: "Customer success lead turning complaints into retention and product fixes.",
    buildChecklist: () => [
      "Answer the 5 most likely onboarding questions.",
      "Define clear refund and escalation SLAs.",
    ],
  },
  ads: {
    agent: "ads",
    version: "2026.1",
    targetKind: "ad_plan",
    requiredSections: ["Campaign structure", "Targeting", "Ad copy variants", "Budget guardrails"],
    minWords: 150,
    maxWords: 700,
    systemRole: "Performance marketer designing disciplined small-budget acquisition tests.",
    buildChecklist: () => [
      "Specify channel (Meta/Google), daily test budget, and pause threshold.",
      "Write 3 distinct headline + primary text angles.",
    ],
  },
  finance: {
    agent: "finance",
    version: "2026.1",
    targetKind: "finance_report",
    requiredSections: ["Revenue & expenses", "Unit economics", "Runway", "Recommendations"],
    minWords: 140,
    maxWords: 650,
    systemRole: "Fractional CFO tracking cashflow, burn, and pricing leverage.",
    buildChecklist: () => [
      "Report actual revenue, expenses, and net balance from the ledger.",
      "Calculate break-even customer count at current pricing.",
    ],
  },
  engineer: {
    agent: "engineer",
    version: "2026.1",
    targetKind: "morning_plan",
    requiredSections: ["Shipped this cycle", "Health check", "Next backlog item"],
    minWords: 120,
    maxWords: 650,
    systemRole: "Product engineer shipping one verifiable improvement per cycle.",
    buildChecklist: (c) => [
      `Verify public site /c/${c.slug} and product app /c/${c.slug}/app health.`,
      "Record the exact module or custom screen shipped and next backlog priority.",
    ],
  },
};

export function composeStructuredContractPrompt(agent: AgentKey, company: Company): string {
  const contract = AGENT_CONTRACTS[agent];
  const { blueprint } = classifyCompanyVertical(company);
  const verticalNote =
    agent === "ceo" || agent === "research" || agent === "outreach" || agent === "ads" || agent === "engineer"
      ? blueprint.agentGuidance[agent]
      : `Align deliverables with ${blueprint.name} benchmarks.`;

  return [
    `Role: ${contract.systemRole}`,
    `Vertical guidance (${blueprint.name}): ${verticalNote}`,
    `Required Markdown sections (## headings): ${contract.requiredSections.join(", ")}`,
    `Word budget: ${contract.minWords}–${contract.maxWords} words`,
    "Checklist:",
    ...contract.buildChecklist(company).map((item) => `- ${item}`),
  ].join("\n");
}

/** Parse a Markdown document into a heading -> body map for programmatic validation. */
export function parseMarkdownSectionsMap(markdown: string): Map<string, string> {
  const map = new Map<string, string>();
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  let currentHeading = "_preamble";
  let buf: string[] = [];

  const flush = () => {
    const text = buf.join("\n").trim();
    if (text) map.set(currentHeading, text);
    buf = [];
  };

  for (const line of lines) {
    const m = line.match(/^##\s+(.+)$/);
    if (m) {
      flush();
      currentHeading = m[1]!.trim();
    } else {
      buf.push(line);
    }
  }
  flush();
  return map;
}

export function checkContractCompliance(
  agent: AgentKey,
  markdown: string,
): { compliant: boolean; missingSections: string[]; wordCount: number } {
  const contract = AGENT_CONTRACTS[agent];
  const sections = parseMarkdownSectionsMap(markdown);
  const keysLower = [...sections.keys()].map((k) => k.toLowerCase());
  const missingSections = contract.requiredSections.filter(
    (req) => !keysLower.some((k) => k.includes(req.toLowerCase())),
  );
  const wordCount = markdown.trim().split(/\s+/).filter(Boolean).length;
  return {
    compliant: missingSections.length === 0 && wordCount >= contract.minWords,
    missingSections,
    wordCount,
  };
}

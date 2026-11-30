/**
 * Deterministic buyer-persona simulator stress-testing landing copy and outreach
 * drafts against common B2B and SMB buyer objections.
 */

export type BuyerPersonaId =
  | "skeptical_cfo"
  | "busy_operator"
  | "security_lead"
  | "smb_owner"
  | "dev_champion";

export interface PersonaFeedback {
  personaId: BuyerPersonaId;
  personaName: string;
  resonanceScore: number;
  likelyObjections: string[];
  suggestedFix: string;
}

interface PersonaProfile {
  id: BuyerPersonaId;
  name: string;
  rewardTerms: string[];
  penaltyTerms: string[];
  coreObjection: string;
  fixHint: string;
}

const PERSONAS: PersonaProfile[] = [
  {
    id: "skeptical_cfo",
    name: "Skeptical CFO / Controller",
    rewardTerms: ["roi", "payback", "save", "cost", "price", "margin", "invoice", "cancel anytime"],
    penaltyTerms: ["magic", "revolutionary", "10x guaranteed"],
    coreObjection: "Where is the quantifiable payback within 30–90 days?",
    fixHint: "Add concrete monthly price clarity and hours or dollars saved.",
  },
  {
    id: "busy_operator",
    name: "Time-Starved Operations Lead",
    rewardTerms: ["minute", "automate", "template", "csv", "import", "dashboard", "alert"],
    penaltyTerms: ["enterprise onboarding", "6 weeks"],
    coreObjection: "How long does setup take before my team gets value?",
    fixHint: "Highlight quick CSV import and out-of-the-box templates.",
  },
  {
    id: "security_lead",
    name: "Security & Compliance Reviewer",
    rewardTerms: ["audit", "encrypt", "hmac", "role", "export", "privacy", "opt-out", "gdpr"],
    penaltyTerms: ["no auth needed"],
    coreObjection: "How are customer data, secrets, and audit logs protected?",
    fixHint: "Call out scoped access, audit trails, and data ownership.",
  },
  {
    id: "smb_owner",
    name: "Local / SMB Owner-Operator",
    rewardTerms: ["simple", "phone", "qr", "customer", "review", "print", "free trial"],
    penaltyTerms: ["kubernetes", "microservice", "llm orchestration"],
    coreObjection: "Is this simple enough for my front-desk staff without IT help?",
    fixHint: "Replace technical jargon with everyday business outcomes.",
  },
  {
    id: "dev_champion",
    name: "Technical Founder / Engineer",
    rewardTerms: ["api", "webhook", "postgres", "sql", "docker", "open", "json", "cli"],
    penaltyTerms: ["black box", "proprietary lock-in"],
    coreObjection: "Can I inspect the schema, call APIs, and export my data?",
    fixHint: "Mention OpenAPI docs, webhooks, and downloadable SQL/source.",
  },
];

export function simulatePersonaReactions(copyText: string): PersonaFeedback[] {
  const lower = copyText.toLowerCase();

  return PERSONAS.map((p) => {
    const hits = p.rewardTerms.filter((t) => lower.includes(t));
    const penalties = p.penaltyTerms.filter((t) => lower.includes(t));
    const base = 45 + hits.length * 10 - penalties.length * 15;
    const resonanceScore = Math.max(10, Math.min(100, base));

    const likelyObjections = [p.coreObjection];
    if (penalties.length) {
      likelyObjections.push(`Distrusts hype/friction phrasing: ${penalties.join(", ")}`);
    }

    return {
      personaId: p.id,
      personaName: p.name,
      resonanceScore,
      likelyObjections,
      suggestedFix: hits.length >= 3 ? "Messaging resonates well with this buyer." : p.fixHint,
    };
  }).sort((a, b) => b.resonanceScore - a.resonanceScore);
}

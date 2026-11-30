import type { InboxMessage } from "@/lib/nightshift/types";

/**
 * Automated inbound support classifier, sentiment detector, and priority router.
 */

export type SupportCategory =
  | "billing_refund"
  | "bug_report"
  | "feature_request"
  | "cancellation"
  | "enterprise_sales"
  | "onboarding"
  | "general";

export interface ClassifiedSupportMessage {
  messageId: string;
  category: SupportCategory;
  priority: "urgent" | "high" | "normal";
  sentiment: "negative" | "neutral" | "positive";
  suggestedOwner: "founder" | "support" | "engineer" | "sales";
  summaryTags: string[];
}

const CATEGORY_RULES: Array<{ category: SupportCategory; owner: ClassifiedSupportMessage["suggestedOwner"]; words: string[] }> = [
  { category: "cancellation", owner: "founder", words: ["cancel", "canceling", "closing account", "leaving", "churn"] },
  { category: "billing_refund", owner: "support", words: ["refund", "invoice", "charged", "billing", "receipt", "card", "stripe"] },
  { category: "bug_report", owner: "engineer", words: ["error", "broken", "crash", "500", "bug", "cannot login", "doesn't work", "failed"] },
  { category: "enterprise_sales", owner: "sales", words: ["enterprise", "sso", "soc2", "annual", "seat", "volume discount", "procurement"] },
  { category: "feature_request", owner: "engineer", words: ["feature", "roadmap", "would love", "integration", "api", "support for"] },
  { category: "onboarding", owner: "support", words: ["setup", "how do i", "getting started", "import", "configure", "help"] },
];

const NEGATIVE_WORDS = ["frustrated", "broken", "terrible", "unacceptable", "angry", "waste", "worst", "urgent"];
const POSITIVE_WORDS = ["love", "great", "awesome", "thanks", "helpful", "fast", "clean"];

export function classifyInboundMessage(msg: Pick<InboxMessage, "id" | "from" | "body">): ClassifiedSupportMessage {
  const lower = msg.body.toLowerCase();
  let category: SupportCategory = "general";
  let suggestedOwner: ClassifiedSupportMessage["suggestedOwner"] = "support";
  const summaryTags: string[] = [];

  for (const rule of CATEGORY_RULES) {
    const matched = rule.words.filter((w) => lower.includes(w));
    if (matched.length > 0) {
      category = rule.category;
      suggestedOwner = rule.owner;
      summaryTags.push(...matched.slice(0, 3));
      break;
    }
  }

  const negCount = NEGATIVE_WORDS.filter((w) => lower.includes(w)).length;
  const posCount = POSITIVE_WORDS.filter((w) => lower.includes(w)).length;
  const sentiment: ClassifiedSupportMessage["sentiment"] =
    negCount > posCount ? "negative" : posCount > negCount ? "positive" : "neutral";

  const priority: ClassifiedSupportMessage["priority"] =
    category === "cancellation" || (category === "bug_report" && sentiment === "negative")
      ? "urgent"
      : category === "billing_refund" || category === "enterprise_sales"
        ? "high"
        : "normal";

  return {
    messageId: msg.id,
    category,
    priority,
    sentiment,
    suggestedOwner,
    summaryTags,
  };
}

export function summarizeInboxQueue(messages: InboxMessage[]) {
  const items = messages.map((m) => ({
    message: m,
    classification: classifyInboundMessage(m),
  }));
  const urgentCount = items.filter((i) => !i.message.sentAt && i.classification.priority === "urgent").length;
  const pendingReplyCount = items.filter((i) => !i.message.sentAt).length;
  return {
    total: items.length,
    pendingReplyCount,
    urgentCount,
    items,
  };
}

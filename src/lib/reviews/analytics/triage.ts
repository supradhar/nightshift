import type { Feedback } from "@/lib/reviews/types";

/**
 * Automated private feedback triage: topic tagging, urgency classification,
 * SLA timers, and empathetic response templates.
 */

export type FeedbackTopic =
  | "wait_time"
  | "staff"
  | "pricing"
  | "quality"
  | "cleanliness"
  | "billing"
  | "general";

export type TriageUrgency = "critical" | "high" | "normal";

export interface TriagedFeedback {
  feedback: Feedback;
  urgency: TriageUrgency;
  topics: FeedbackTopic[];
  slaHours: number;
  slaBreached: boolean;
  suggestedReply: string;
}

const TOPIC_KEYWORDS: Record<Exclude<FeedbackTopic, "general">, string[]> = {
  wait_time: ["wait", "slow", "late", "delay", "minutes", "hour", "line", "appointment"],
  staff: ["rude", "staff", "manager", "service", "employee", "cashier", "tech", "attitude"],
  pricing: ["price", "expensive", "overcharged", "cost", "fee", "quote", "worth"],
  quality: ["broken", "cold", "wrong", "defective", "mistake", "quality", "bad"],
  cleanliness: ["dirty", "mess", "clean", "smell", "bathroom", "floor", "hygiene"],
  billing: ["refund", "charge", "invoice", "receipt", "card", "double", "billing"],
};

const CRITICAL_RE = /\b(fraud|lawyer|unsafe|injury|health\s+department|chargeback|stolen|harass)\b/i;

export function classifyFeedbackTopics(message: string): FeedbackTopic[] {
  const lower = message.toLowerCase();
  const topics: FeedbackTopic[] = [];
  for (const [topic, words] of Object.entries(TOPIC_KEYWORDS) as Array<[Exclude<FeedbackTopic, "general">, string[]]>) {
    if (words.some((w) => lower.includes(w))) {
      topics.push(topic);
    }
  }
  return topics.length ? topics : ["general"];
}

export function classifyFeedbackUrgency(feedback: Pick<Feedback, "rating" | "message">): TriageUrgency {
  if (CRITICAL_RE.test(feedback.message)) return "critical";
  if (feedback.rating <= 2) return "high";
  return "normal";
}

export function draftFeedbackResponse(
  businessName: string,
  feedback: Pick<Feedback, "name" | "rating">,
  topics: FeedbackTopic[],
): string {
  const greeting = feedback.name.trim() ? `Hi ${feedback.name.trim()},` : "Hi there,";
  const topicNote =
    topics[0] === "wait_time"
      ? "We take wait times seriously and are reviewing our scheduling right away."
      : topics[0] === "billing" || topics[0] === "pricing"
        ? "We would like to review your receipt and make sure any billing concern is resolved cleanly."
        : topics[0] === "staff"
          ? "We appreciate you sharing this directly so our manager can follow up with the team."
          : "Thank you for flagging this privately so we can fix it directly.";

  const closing =
    feedback.rating <= 2
      ? `Please reply to this message or ask for the manager at ${businessName} so we can make this right.`
      : `Thank you again for helping ${businessName} improve.`;

  return `${greeting}\n\nThank you for taking a moment to share feedback with ${businessName}. ${topicNote} ${closing}`;
}

export function triageFeedbackItem(
  businessName: string,
  feedback: Feedback,
  nowMs = Date.now(),
): TriagedFeedback {
  const topics = classifyFeedbackTopics(feedback.message);
  const urgency = classifyFeedbackUrgency(feedback);
  const slaHours = urgency === "critical" ? 2 : urgency === "high" ? 12 : 48;
  const ageHours = (nowMs - Date.parse(feedback.ts)) / 3_600_000;
  const slaBreached = !feedback.resolved && ageHours > slaHours;

  return {
    feedback,
    urgency,
    topics,
    slaHours,
    slaBreached,
    suggestedReply: draftFeedbackResponse(businessName, feedback, topics),
  };
}

export function triageFeedbackInbox(
  businessName: string,
  items: Feedback[],
  nowMs = Date.now(),
): {
  triaged: TriagedFeedback[];
  unresolvedCount: number;
  breachedCount: number;
  byTopic: Record<FeedbackTopic, number>;
} {
  const triaged = items.map((f) => triageFeedbackItem(businessName, f, nowMs));
  const byTopic: Record<FeedbackTopic, number> = {
    wait_time: 0,
    staff: 0,
    pricing: 0,
    quality: 0,
    cleanliness: 0,
    billing: 0,
    general: 0,
  };
  for (const item of triaged) {
    for (const t of item.topics) byTopic[t] += 1;
  }

  return {
    triaged,
    unresolvedCount: triaged.filter((t) => !t.feedback.resolved).length,
    breachedCount: triaged.filter((t) => t.slaBreached).length,
    byTopic,
  };
}

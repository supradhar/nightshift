import type { Feedback } from "@/lib/reviews/types";
import { classifyFeedbackTopics, type FeedbackTopic } from "@/lib/reviews/analytics/triage";

/**
 * Configurable feedback routing rule engine for multi-location TapReview accounts.
 */

export interface RoutingRule {
  id: string;
  name: string;
  enabled: boolean;
  maxRating?: number;
  minRating?: number;
  topics?: FeedbackTopic[];
  keywords?: string[];
  assignOwner: string;
  slaHours: number;
  notifyWebhookUrl?: string;
}

export interface RoutingDecision {
  feedbackId: string;
  matchedRuleId: string | null;
  matchedRuleName: string;
  assignedOwner: string;
  slaHours: number;
  notifyWebhookUrl?: string;
  topics: FeedbackTopic[];
}

export function matchesRoutingRule(rule: RoutingRule, feedback: Feedback, topics: FeedbackTopic[]): boolean {
  if (!rule.enabled) return false;
  if (rule.maxRating !== undefined && feedback.rating > rule.maxRating) return false;
  if (rule.minRating !== undefined && feedback.rating < rule.minRating) return false;
  if (rule.topics?.length && !rule.topics.some((t) => topics.includes(t))) return false;
  if (rule.keywords?.length) {
    const lower = feedback.message.toLowerCase();
    if (!rule.keywords.some((kw) => lower.includes(kw.toLowerCase()))) return false;
  }
  return true;
}

export function evaluateRoutingRules(
  rules: RoutingRule[],
  feedback: Feedback,
  defaultOwner = "Location Manager",
): RoutingDecision {
  const topics = classifyFeedbackTopics(feedback.message);
  for (const rule of rules) {
    if (matchesRoutingRule(rule, feedback, topics)) {
      return {
        feedbackId: feedback.id,
        matchedRuleId: rule.id,
        matchedRuleName: rule.name,
        assignedOwner: rule.assignOwner,
        slaHours: rule.slaHours,
        notifyWebhookUrl: rule.notifyWebhookUrl,
        topics,
      };
    }
  }

  return {
    feedbackId: feedback.id,
    matchedRuleId: null,
    matchedRuleName: "Default fallback",
    assignedOwner: defaultOwner,
    slaHours: feedback.rating <= 2 ? 12 : 48,
    topics,
  };
}

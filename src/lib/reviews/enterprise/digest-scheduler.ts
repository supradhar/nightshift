import type { Feedback, Location, LocationStats, User } from "@/lib/reviews/types";
import { renderMarkdownToSafeHtml } from "@/lib/platform/markdown-report";
import { buildFleetDigestReport } from "./digest-report";

/**
 * Prepares weekly reputation digest email payloads for TapReview Pro customers.
 */

export interface DigestEmailPayload {
  userId: string;
  to: string;
  subject: string;
  text: string;
  html: string;
}

export function buildProDigestEmail(
  user: Pick<User, "id" | "email" | "plan">,
  entries: Array<{ location: Location; stats: LocationStats; feedback: Feedback[] }>,
): DigestEmailPayload | null {
  if (user.plan !== "pro" || entries.length === 0) return null;
  const report = buildFleetDigestReport(entries);
  const subject = `TapReview Weekly Digest: ${report.totalRatings} ratings (${report.weightedAverageRating ?? "—"}★ avg)`;
  const html = renderMarkdownToSafeHtml(report.markdown);

  return {
    userId: user.id,
    to: user.email,
    subject,
    text: report.markdown,
    html,
  };
}

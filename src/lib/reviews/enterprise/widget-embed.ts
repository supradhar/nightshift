import type { Location } from "@/lib/reviews/types";
import { escapeHtml } from "@/lib/platform/markdown-report";

/**
 * Generates copy-pasteable HTML & Markdown embed snippets for TapReview websites.
 */

export function buildWebsiteEmbedSnippets(
  location: Pick<Location, "name" | "slug">,
  baseUrl: string,
): { htmlBadgeSnippet: string; iframeButtonSnippet: string; markdownBadge: string } {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const ratingUrl = `${cleanBase}/r/${encodeURIComponent(location.slug)}?src=website`;
  const badgeSvgUrl = `${cleanBase}/api/r/${encodeURIComponent(location.slug)}/badge`;

  const htmlBadgeSnippet = `<a href="${escapeHtml(ratingUrl)}" target="_blank" rel="noopener noreferrer"><img src="${escapeHtml(badgeSvgUrl)}" alt="${escapeHtml(location.name)} reviews on TapReview" width="260" height="72" /></a>`;

  const iframeButtonSnippet = `<a href="${escapeHtml(ratingUrl)}" style="display:inline-block;padding:10px 16px;border-radius:8px;background:#18181b;color:#fff;font-family:sans-serif;text-decoration:none;font-weight:600;">Rate ${escapeHtml(location.name)}</a>`;

  const markdownBadge = `[![${location.name} Reviews](${badgeSvgUrl})](${ratingUrl})`;

  return {
    htmlBadgeSnippet,
    iframeButtonSnippet,
    markdownBadge,
  };
}

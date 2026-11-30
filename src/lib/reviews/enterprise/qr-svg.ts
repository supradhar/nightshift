import { escapeHtml } from "@/lib/platform/markdown-report";

/**
 * Pure TypeScript SVG reputation badge renderer for TapReview websites and email footers.
 */

export function renderReputationBadgeSvg(input: {
  businessName: string;
  averageRating: number | null;
  reviewCount: number;
  accent?: string;
}): string {
  const accent = input.accent && /^#[0-9a-fA-F]{3,8}$/.test(input.accent) ? input.accent : "#18181b";
  const ratingText = input.averageRating !== null ? `${input.averageRating.toFixed(1)} ★` : "New";
  const countText = `${input.reviewCount} rating${input.reviewCount === 1 ? "" : "s"}`;
  const title = escapeHtml(input.businessName.slice(0, 32));

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="260" height="72" viewBox="0 0 260 72" role="img">',
    `<rect x="1" y="1" width="258" height="70" rx="12" fill="#ffffff" stroke="${accent}" stroke-width="1.5"/>`,
    `<rect x="12" y="14" width="64" height="44" rx="8" fill="${accent}"/>`,
    `<text x="44" y="42" text-anchor="middle" font-family="system-ui,sans-serif" font-size="16" font-weight="700" fill="#ffffff">${escapeHtml(ratingText)}</text>`,
    `<text x="88" y="32" font-family="system-ui,sans-serif" font-size="13" font-weight="600" fill="#111827">${title}</text>`,
    `<text x="88" y="50" font-family="system-ui,sans-serif" font-size="11" fill="#6b7280">TapReview · ${escapeHtml(countText)}</text>`,
    "</svg>",
  ].join("");
}

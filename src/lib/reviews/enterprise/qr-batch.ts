import { parseCsv } from "@/lib/platform/csv";
import { validateOutboundUrl } from "@/lib/platform/http";

/**
 * Bulk CSV location importer and QR manifest builder for multi-location TapReview fleets.
 */

export interface BatchLocationInput {
  name: string;
  googleReviewUrl: string;
  tagline: string;
  notifyEmail: string;
  accent: string;
}

export interface BatchParseResult {
  valid: BatchLocationInput[];
  errors: Array<{ row: number; reason: string }>;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function parseLocationBatchCsv(csvText: string): BatchParseResult {
  const parsed = parseCsv(csvText, { normalizeHeaders: true, maxRows: 500 });
  const valid: BatchLocationInput[] = [];
  const errors: Array<{ row: number; reason: string }> = [];

  parsed.rows.forEach((row, idx) => {
    const rowNum = idx + 2;
    const name = (row.name || row.business_name || row.location || "").trim();
    const googleReviewUrl = (row.google_review_url || row.review_url || row.url || "").trim();
    const tagline = (row.tagline || "How was your visit today?").trim();
    const notifyEmail = (row.notify_email || row.email || "").trim().toLowerCase();
    const accentRaw = (row.accent || "#18181b").trim();

    if (!name || name.length < 2) {
      errors.push({ row: rowNum, reason: "Missing or too-short location name" });
      return;
    }

    try {
      validateOutboundUrl(googleReviewUrl, false);
    } catch {
      errors.push({ row: rowNum, reason: `Invalid Google review URL "${googleReviewUrl}"` });
      return;
    }

    if (notifyEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(notifyEmail)) {
      errors.push({ row: rowNum, reason: `Invalid notify_email "${notifyEmail}"` });
      return;
    }

    valid.push({
      name: name.slice(0, 80),
      googleReviewUrl,
      tagline: tagline.slice(0, 120),
      notifyEmail,
      accent: HEX_COLOR_RE.test(accentRaw) ? accentRaw : "#18181b",
    });
  });

  return { valid, errors };
}

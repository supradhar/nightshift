import type { Location } from "@/lib/reviews/types";
import { escapeHtml } from "@/lib/platform/markdown-report";

/**
 * Generates print-ready SVG/HTML posters, table tents, receipt footers,
 * and SMS/email solicitation scripts for TapReview locations.
 */

export type PosterFormat = "a5" | "a4" | "letter" | "card_4x6";

export interface PosterSpec {
  format: PosterFormat;
  label: string;
  widthMm: number;
  heightMm: number;
}

export const POSTER_SPECS: Record<PosterFormat, PosterSpec> = {
  a5: { format: "a5", label: "A5 Counter Sign (148×210mm)", widthMm: 148, heightMm: 210 },
  a4: { format: "a4", label: "A4 Wall Poster (210×297mm)", widthMm: 210, heightMm: 297 },
  letter: { format: "letter", label: "US Letter (216×279mm)", widthMm: 216, heightMm: 279 },
  card_4x6: { format: "card_4x6", label: "4×6 Table Card (102×152mm)", widthMm: 102, heightMm: 152 },
};

export interface ShareScripts {
  sms: string;
  emailSubject: string;
  emailBody: string;
  receiptFooter: string;
  qrUrl: string;
}

export function buildShareScripts(
  location: Pick<Location, "name" | "slug" | "tagline">,
  baseUrl: string,
): ShareScripts {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const link = (src: string) => `${cleanBase}/r/${location.slug}?src=${src}`;

  return {
    qrUrl: link("qr"),
    sms: `Thanks for visiting ${location.name}! Mind taking 10 seconds to tap a star and share how it went? ${link("sms")}`,
    emailSubject: `How was your visit to ${location.name}?`,
    emailBody: [
      "Hi there,",
      "",
      `Thank you for choosing ${location.name}. Your feedback helps our small team improve every week.`,
      "",
      `Tap a star here (takes 10 seconds): ${link("email")}`,
      "",
      `Warm regards,\nThe ${location.name} Team`,
    ].join("\n"),
    receiptFooter: [
      `How did we do today at ${location.name}?`,
      `Scan or visit: ${link("receipt")}`,
    ].join("\n"),
  };
}

/** Render a standalone printable HTML page embedding the location QR image URL. */
export function renderPrintablePosterHtml(
  location: Pick<Location, "name" | "slug" | "tagline" | "accent">,
  baseUrl: string,
  format: PosterFormat = "a5",
): string {
  const spec = POSTER_SPECS[format];
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const qrImgUrl = `${cleanBase}/api/qr/${encodeURIComponent(location.slug)}?format=svg&size=360`;
  const ratingUrl = `${cleanBase}/r/${encodeURIComponent(location.slug)}?src=qr`;
  const accent = /^#[0-9a-fA-F]{3,8}$/.test(location.accent) ? location.accent : "#18181b";

  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8" />',
    `<title>${escapeHtml(location.name)} — QR Review Sign</title>`,
    "<style>",
    `@page { size: ${spec.widthMm}mm ${spec.heightMm}mm; margin: 12mm; }`,
    "body { font-family: system-ui, -apple-system, sans-serif; color: #111827; text-align: center; margin: 0; padding: 24px; }",
    `.card { border: 2px solid ${accent}; border-radius: 20px; padding: 28px 20px; max-width: 480px; margin: 0 auto; }`,
    `.badge { display: inline-block; background: ${accent}; color: #fff; font-size: 12px; font-weight: 600; padding: 4px 12px; border-radius: 999px; }`,
    "h1 { font-size: 26px; margin: 14px 0 6px; }",
    "p.tag { color: #4b5563; font-size: 15px; margin: 0 0 20px; }",
    "img.qr { width: 220px; height: 220px; border: 1px solid #e5e7eb; border-radius: 12px; padding: 8px; }",
    "p.url { font-family: ui-monospace, monospace; font-size: 12px; color: #6b7280; margin-top: 16px; word-break: break-all; }",
    "</style>",
    "</head>",
    "<body>",
    '<div class="card">',
    '<span class="badge">TAP OR SCAN TO RATE</span>',
    `<h1>${escapeHtml(location.name)}</h1>`,
    `<p class="tag">${escapeHtml(location.tagline || "How was your experience today?")}</p>`,
    `<img class="qr" src="${escapeHtml(qrImgUrl)}" alt="Review QR code" />`,
    `<p class="url">${escapeHtml(ratingUrl)}</p>`,
    "</div>",
    "</body>",
    "</html>",
  ].join("\n");
}

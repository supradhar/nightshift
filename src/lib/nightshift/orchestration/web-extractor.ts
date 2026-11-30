import { sanitizeResearchContent } from "@/lib/nightshift/intelligence/guardrails";

/**
 * Clean HTML-to-Markdown extractor, OpenGraph metadata parser,
 * and citation link extractor for Nightshift web research.
 */

export interface ExtractedWebPage {
  url: string;
  title: string;
  description: string;
  headings: string[];
  bodyMarkdown: string;
  outboundLinks: string[];
  wordCount: number;
  flaggedInjections: number;
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&nbsp;/gi, " ");
}

function extractMetaTag(html: string, nameOrProp: string): string {
  const re1 = new RegExp(
    `<meta[^>]+(?:name|property)=["']${nameOrProp}["'][^>]+content=["']([^"']*)["']`,
    "i",
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']*)["'][^>]+(?:name|property)=["']${nameOrProp}["']`,
    "i",
  );
  const match = html.match(re1) ?? html.match(re2);
  return match?.[1] ? decodeHtmlEntities(match[1].trim()) : "";
}

/** Extract clean, injection-sanitized readable text and metadata from raw HTML. */
export function extractWebPageSummary(url: string, rawHtml: string, maxChars = 4000): ExtractedWebPage {
  const titleMatch = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title =
    extractMetaTag(rawHtml, "og:title") ||
    (titleMatch?.[1] ? decodeHtmlEntities(titleMatch[1].replace(/\s+/g, " ").trim()) : url);
  const description =
    extractMetaTag(rawHtml, "description") || extractMetaTag(rawHtml, "og:description");

  const headings: string[] = [];
  const headingRe = /<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi;
  let hm: RegExpExecArray | null;
  while ((hm = headingRe.exec(rawHtml)) !== null && headings.length < 20) {
    const cleanH = decodeHtmlEntities(hm[1]!.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
    if (cleanH.length >= 3) headings.push(cleanH);
  }

  const outboundLinks = new Set<string>();
  const linkRe = /<a[^>]+href=["'](https?:\/\/[^"']+)["']/gi;
  let lm: RegExpExecArray | null;
  while ((lm = linkRe.exec(rawHtml)) !== null && outboundLinks.size < 25) {
    outboundLinks.add(lm[1]!);
  }

  const stripped = rawHtml
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<(?:p|div|li|br|h[1-6]|tr)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ");

  const decoded = decodeHtmlEntities(stripped)
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line.length >= 3)
    .join("\n");

  const sanitized = sanitizeResearchContent(decoded, maxChars);
  const wordCount = sanitized.cleanText ? sanitized.cleanText.split(/\s+/).length : 0;

  return {
    url,
    title,
    description,
    headings,
    bodyMarkdown: sanitized.cleanText,
    outboundLinks: [...outboundLinks],
    wordCount,
    flaggedInjections: sanitized.flaggedInjections,
  };
}

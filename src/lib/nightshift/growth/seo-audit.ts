/**
 * Automated SEO, accessibility, and conversion audit for Nightshift-generated landing HTML.
 */

export interface LandingAuditCheck {
  id: string;
  category: "seo" | "accessibility" | "conversion" | "performance";
  passed: boolean;
  points: number;
  message: string;
}

export interface LandingAuditReport {
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
  titleLength: number;
  metaDescriptionLength: number;
  wordCount: number;
  checks: LandingAuditCheck[];
  recommendations: string[];
}

function stripTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function check(
  id: string,
  category: LandingAuditCheck["category"],
  passed: boolean,
  points: number,
  message: string,
): LandingAuditCheck {
  return { id, category, passed, points, message };
}

export function auditLandingHtml(html: string): LandingAuditReport {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const titleText = titleMatch?.[1]?.trim() ?? "";

  const descMatch =
    html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i) ??
    html.match(/<meta[^>]*content=["']([^"']*)["'][^>]*name=["']description["']/i);
  const descText = descMatch?.[1]?.trim() ?? "";

  const h1Count = (html.match(/<h1\b/gi) ?? []).length;
  const hasViewport = /<meta[^>]*name=["']viewport["']/i.test(html);
  const hasLang = /<html[^>]*\blang=["'][a-z]{2}/i.test(html);
  const hasOg = /<meta[^>]*property=["']og:(?:title|description)["']/i.test(html);
  const hasFormOrCta = /(<form\b|href=["'][^"']*checkout|type=["']submit["'])/i.test(html);
  const hasInlineScript = (html.match(/<script\b/gi) ?? []).length;

  const imgs = html.match(/<img\b[^>]*>/gi) ?? [];
  const imgsMissingAlt = imgs.filter((tag) => !/\balt=["'][^"']+["']/i.test(tag)).length;

  const visibleText = stripTags(html);
  const wordCount = visibleText ? visibleText.split(" ").length : 0;

  const checks: LandingAuditCheck[] = [
    check(
      "title_tag",
      "seo",
      titleText.length >= 10 && titleText.length <= 70,
      15,
      titleText
        ? `Title tag length is ${titleText.length} chars (target 10–70).`
        : "Missing <title> tag for search snippets.",
    ),
    check(
      "meta_description",
      "seo",
      descText.length >= 50 && descText.length <= 165,
      15,
      descText
        ? `Meta description is ${descText.length} chars (target 50–165).`
        : "Add a <meta name=\"description\"> tag summarizing the value prop.",
    ),
    check("open_graph", "seo", hasOg, 10, "Add OpenGraph og:title / og:description tags for social link previews."),
    check("single_h1", "accessibility", h1Count === 1, 15, `Found ${h1Count} <h1> element(s); use exactly one main <h1>.`),
    check("html_lang", "accessibility", hasLang, 10, "Set lang=\"en\" on the root <html> element."),
    check("viewport_meta", "accessibility", hasViewport, 10, "Include <meta name=\"viewport\"> for mobile responsiveness."),
    check(
      "image_alts",
      "accessibility",
      imgsMissingAlt === 0,
      10,
      imgsMissingAlt === 0 ? "All images include alt text." : `${imgsMissingAlt} <img> tag(s) lack descriptive alt attributes.`,
    ),
    check(
      "cta_presence",
      "conversion",
      hasFormOrCta && wordCount >= 80,
      10,
      "Landing page should include a waitlist form or checkout CTA and >= 80 words of copy.",
    ),
    check(
      "script_footprint",
      "performance",
      hasInlineScript <= 2,
      5,
      "Keep script tags minimal for fast first contentful paint.",
    ),
  ];

  const total = checks.reduce((s, c) => s + c.points, 0);
  const earned = checks.filter((c) => c.passed).reduce((s, c) => s + c.points, 0);
  const score = total > 0 ? Math.round((earned / total) * 100) : 0;
  const grade = score >= 90 ? "A" : score >= 80 ? "B" : score >= 70 ? "C" : score >= 60 ? "D" : "F";

  return {
    score,
    grade,
    titleLength: titleText.length,
    metaDescriptionLength: descText.length,
    wordCount,
    checks,
    recommendations: checks.filter((c) => !c.passed).map((c) => c.message),
  };
}

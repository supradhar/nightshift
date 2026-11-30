import type { Company } from "@/lib/nightshift/types";
import type { CompanyProduct } from "./types";
import { escapeHtml } from "@/lib/platform/markdown-report";

/**
 * Multi-theme HTML/CSS landing page compiler for `/c/<slug>` public sites.
 */

export type LandingThemeId =
  | "minimal_mono"
  | "saas_dark"
  | "warm_local"
  | "editorial"
  | "technical_docs"
  | "studio_bold";

export interface LandingThemeTokens {
  id: LandingThemeId;
  name: string;
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  accentInk: string;
  border: string;
  fontStack: string;
}

export const LANDING_THEMES: Record<LandingThemeId, LandingThemeTokens> = {
  minimal_mono: {
    id: "minimal_mono",
    name: "Minimal Mono",
    bg: "#fafafa",
    surface: "#ffffff",
    ink: "#111827",
    muted: "#4b5563",
    accent: "#111827",
    accentInk: "#ffffff",
    border: "#e5e7eb",
    fontStack: "system-ui, -apple-system, sans-serif",
  },
  saas_dark: {
    id: "saas_dark",
    name: "SaaS Obsidian",
    bg: "#09090b",
    surface: "#18181b",
    ink: "#fafafa",
    muted: "#a1a1aa",
    accent: "#6366f1",
    accentInk: "#ffffff",
    border: "#27272a",
    fontStack: "Inter, system-ui, sans-serif",
  },
  warm_local: {
    id: "warm_local",
    name: "Warm Local",
    bg: "#fffbf5",
    surface: "#ffffff",
    ink: "#1c1917",
    muted: "#57534e",
    accent: "#b45309",
    accentInk: "#ffffff",
    border: "#e7e5e4",
    fontStack: "Georgia, ui-serif, serif",
  },
  editorial: {
    id: "editorial",
    name: "Editorial Serif",
    bg: "#f8f7f4",
    surface: "#ffffff",
    ink: "#18181b",
    muted: "#52525b",
    accent: "#0f766e",
    accentInk: "#ffffff",
    border: "#d4d4d8",
    fontStack: "Georgia, Cambria, serif",
  },
  technical_docs: {
    id: "technical_docs",
    name: "Technical Docs",
    bg: "#f8fafc",
    surface: "#ffffff",
    ink: "#0f172a",
    muted: "#475569",
    accent: "#0284c7",
    accentInk: "#ffffff",
    border: "#cbd5e1",
    fontStack: "ui-monospace, SFMono-Regular, Menlo, monospace",
  },
  studio_bold: {
    id: "studio_bold",
    name: "Studio Bold",
    bg: "#ffffff",
    surface: "#f4f4f5",
    ink: "#09090b",
    muted: "#3f3f46",
    accent: "#dc2626",
    accentInk: "#ffffff",
    border: "#e4e4e7",
    fontStack: "system-ui, -apple-system, sans-serif",
  },
};

export interface LandingRenderOptions {
  theme?: LandingThemeId;
  features?: string[];
  faqs?: Array<{ q: string; a: string }>;
}

export function renderThemedLandingHtml(
  company: Company,
  product: CompanyProduct,
  options: LandingRenderOptions = {},
): string {
  const tokens = LANDING_THEMES[options.theme ?? "minimal_mono"];
  const priceDollars = Math.max(1, Math.round((product.plan.priceCents ?? 2900) / 100));
  const title = escapeHtml(product.spec?.productTitle || company.name);
  const oneLiner = escapeHtml(product.spec?.oneLiner || company.idea);
  const customer = escapeHtml(company.targetCustomer || "modern teams");

  const featureBullets = (
    options.features?.length
      ? options.features
      : (product.spec?.entities ?? []).map((e) => `Manage ${e.plural} in one structured workspace`)
  ).slice(0, 6);

  const faqs = options.faqs?.length
    ? options.faqs
    : [
        {
          q: `Who is ${company.name} built for?`,
          a: `Designed specifically for ${company.targetCustomer || "operators who want measurable results without manual spreadsheets"}.`,
        },
        {
          q: "How fast can we get started?",
          a: `Join the waitlist or start directly at /c/${company.slug}/app in under two minutes.`,
        },
      ];

  return [
    "<!doctype html>",
    '<html lang="en">',
    "<head>",
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    `<title>${title} — ${oneLiner.slice(0, 60)}</title>`,
    `<meta name="description" content="${oneLiner.slice(0, 155)}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${oneLiner.slice(0, 155)}" />`,
    "<style>",
    `body { margin:0; font-family:${tokens.fontStack}; background:${tokens.bg}; color:${tokens.ink}; line-height:1.6; }`,
    ".wrap { max-width:920px; margin:0 auto; padding:48px 20px; }",
    `.card { background:${tokens.surface}; border:1px solid ${tokens.border}; border-radius:16px; padding:24px; }`,
    `.btn { display:inline-block; background:${tokens.accent}; color:${tokens.accentInk}; padding:10px 18px; border-radius:10px; text-decoration:none; font-weight:600; border:0; cursor:pointer; }`,
    `.muted { color:${tokens.muted}; }`,
    ".grid { display:grid; gap:16px; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); margin-top:24px; }",
    "input { padding:10px 12px; border-radius:8px; border:1px solid #cbd5e1; width:100%; max-width:280px; }",
    "</style>",
    "</head>",
    "<body>",
    '<main class="wrap">',
    `<header style="display:flex;justify-content:space-between;align-items:center;margin-bottom:48px;"><strong>${escapeHtml(company.name)}</strong><a class="btn" href="/c/${escapeHtml(company.slug)}/app">Open App</a></header>`,
    `<section><h1>${title}</h1><p class="muted" style="font-size:18px;max-width:640px;">${oneLiner}</p><p class="muted">Built for ${customer} · $${priceDollars}/mo</p>`,
    `<form method="post" action="/api/c/${escapeHtml(company.slug)}/waitlist" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:20px;">`,
    '<input type="email" name="email" placeholder="you@company.com" required />',
    '<button class="btn" type="submit">Join waitlist</button>',
    "</form></section>",
    '<section class="grid">',
    ...featureBullets.map((b) => `<div class="card"><p>${escapeHtml(b)}</p></div>`),
    "</section>",
    '<section style="margin-top:40px;"><h2>FAQ</h2><div class="grid">',
    ...faqs.map((f) => `<div class="card"><h3>${escapeHtml(f.q)}</h3><p class="muted">${escapeHtml(f.a)}</p></div>`),
    "</div></section>",
    "</main>",
    "</body>",
    "</html>",
  ].join("\n");
}

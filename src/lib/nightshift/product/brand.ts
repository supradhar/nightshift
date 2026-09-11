import type { Company } from "@/lib/nightshift/types";
import type { ProductBrand } from "./types";
import { productStore } from "./store";

export async function ensureBrand(company: Pick<Company, "name" | "idea" | "slug">) {
  await productStore.update(company.slug, (p) => {
    const inferred = inferBrand(company);
    if (!p.brand) {
      p.brand = inferred;
      return;
    }
    // Replace the generic indigo default when the idea has a specific palette.
    if (p.brand.primary === "#4f46e5" && inferred.primary !== "#4f46e5") p.brand = inferred;
  });
}

export function inferBrand(company: Pick<Company, "name" | "idea">): ProductBrand {
  const t = `${company.idea} ${company.name}`.toLowerCase();
  if (/\b(florists?|flowers?|floristry|garden|plants?)\b/.test(t)) {
    return { primary: "#2f6b3c", ink: "#142018", paper: "#f4f1e8", accent: "#c4a35a", font: "Georgia, 'Times New Roman', serif" };
  }
  if (/\b(incidents?|sre|uptime|on-?call|health)\b/.test(t)) {
    return { primary: "#0f766e", ink: "#0b1220", paper: "#f4f6fb", accent: "#38bdf8", font: "ui-sans-serif, system-ui, sans-serif" };
  }
  if (/\b(coffee|roast|cafe)\b/.test(t)) {
    return { primary: "#6b3f24", ink: "#1c140f", paper: "#f7efe6", accent: "#d4a574", font: "Georgia, serif" };
  }
  return { primary: "#4f46e5", ink: "#0f172a", paper: "#ffffff", accent: "#a855f7", font: "ui-sans-serif, system-ui, sans-serif" };
}

export function parseBrandJson(text: string, fallback: ProductBrand): ProductBrand {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = (fence ? fence[1] : text).trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return fallback;
  try {
    const p = JSON.parse(raw.slice(start, end + 1)) as Partial<ProductBrand>;
    const hex = (v: unknown, d: string) => (typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v) ? v : d);
    return {
      primary: hex(p.primary, fallback.primary),
      ink: hex(p.ink, fallback.ink),
      paper: hex(p.paper, fallback.paper),
      accent: hex(p.accent, fallback.accent),
      font: typeof p.font === "string" && p.font.length < 80 ? p.font : fallback.font,
    };
  } catch {
    return fallback;
  }
}

export function brandCssVars(brand: ProductBrand) {
  return {
    ["--product-brand" as string]: brand.primary,
    ["--product-ink" as string]: brand.ink,
    ["--product-paper" as string]: brand.paper,
    ["--product-accent" as string]: brand.accent,
    ["--product-font" as string]: brand.font,
  };
}

export function applyBrandToHtml(html: string, brand: ProductBrand) {
  const tag = `<style id="ns-brand">:root{--ns-brand:${brand.primary};--ns-ink:${brand.ink};--ns-paper:${brand.paper};--ns-accent:${brand.accent}}body{font-family:${brand.font};background:var(--ns-paper);color:var(--ns-ink)}</style>`;
  let out = html.replace(/<style id="ns-brand">[\s\S]*?<\/style>/, "");
  if (/<\/head>/i.test(out)) out = out.replace(/<\/head>/i, `${tag}</head>`);
  else out = tag + out;
  return out;
}

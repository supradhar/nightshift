import type { ProductBrand } from "./types";
import { passesWcagAa, suggestAccessibleInk } from "@/lib/platform/color-contrast";

/**
 * Curated ProductBrand visual identity presets with WCAG AA contrast verification.
 */

export type BrandPresetId = "obsidian" | "emerald" | "amber" | "cobalt" | "rose" | "paper_ink";

export const BRAND_PRESETS: Record<BrandPresetId, ProductBrand> = {
  obsidian: {
    primary: "#18181b",
    ink: "#09090b",
    paper: "#fafafa",
    accent: "#4f46e5",
    font: "system-ui, -apple-system, sans-serif",
  },
  emerald: {
    primary: "#065f46",
    ink: "#0f172a",
    paper: "#f8fafc",
    accent: "#059669",
    font: "system-ui, -apple-system, sans-serif",
  },
  amber: {
    primary: "#b45309",
    ink: "#1c1917",
    paper: "#fffbeb",
    accent: "#d97706",
    font: "Georgia, ui-serif, serif",
  },
  cobalt: {
    primary: "#1d4ed8",
    ink: "#0f172a",
    paper: "#f8fafc",
    accent: "#2563eb",
    font: "Inter, system-ui, sans-serif",
  },
  rose: {
    primary: "#be123c",
    ink: "#18181b",
    paper: "#fff1f2",
    accent: "#e11d48",
    font: "system-ui, -apple-system, sans-serif",
  },
  paper_ink: {
    primary: "#111827",
    ink: "#111827",
    paper: "#ffffff",
    accent: "#374151",
    font: "ui-monospace, SFMono-Regular, Menlo, monospace",
  },
};

export function auditBrandAccessibility(brand: ProductBrand): {
  inkOnPaperPasses: boolean;
  recommendedPrimaryButtonInk: "#111827" | "#ffffff";
} {
  return {
    inkOnPaperPasses: passesWcagAa(brand.ink, brand.paper),
    recommendedPrimaryButtonInk: suggestAccessibleInk(brand.primary),
  };
}

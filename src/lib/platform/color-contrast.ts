/**
 * WCAG 2.1 color contrast checker and accessible ink resolver for
 * Nightshift product brands and TapReview location accents.
 */

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

export function parseHexColor(hex: string): RgbColor | null {
  const clean = hex.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return {
      r: parseInt(clean[0]! + clean[0]!, 16),
      g: parseInt(clean[1]! + clean[1]!, 16),
      b: parseInt(clean[2]! + clean[2]!, 16),
    };
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }
  return null;
}

function linearizeChannel(channel255: number): number {
  const s = channel255 / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/** Compute WCAG 2.1 relative luminance in range [0, 1]. */
export function relativeLuminance(hex: string): number | null {
  const rgb = parseHexColor(hex);
  if (!rgb) return null;
  const r = linearizeChannel(rgb.r);
  const g = linearizeChannel(rgb.g);
  const b = linearizeChannel(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Compute WCAG 2.1 contrast ratio (1..21) between two hex colors. */
export function contrastRatio(hexA: string, hexB: string): number | null {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  if (lumA === null || lumB === null) return null;
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function passesWcagAa(fgHex: string, bgHex: string, largeText = false): boolean {
  const ratio = contrastRatio(fgHex, bgHex);
  if (ratio === null) return false;
  return ratio >= (largeText ? 3.0 : 4.5);
}

/** Pick either dark ink (#111827) or crisp white (#ffffff) for maximum contrast on `bgHex`. */
export function suggestAccessibleInk(bgHex: string): "#111827" | "#ffffff" {
  const darkRatio = contrastRatio("#111827", bgHex) ?? 0;
  const lightRatio = contrastRatio("#ffffff", bgHex) ?? 0;
  return lightRatio >= darkRatio ? "#ffffff" : "#111827";
}

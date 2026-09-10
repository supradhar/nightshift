/** Infer a monthly USD price from founder copy or generated HTML. Ignore one-off amounts. */
export function inferMonthlyPriceCents(...texts: string[]): number | undefined {
  const t = texts.filter(Boolean).join("\n");
  if (!t) return undefined;
  const patterns = [
    /\$(\d{1,4})(?:\.\d{2})?\s*(?:\/\s*mo(?:nth)?|per month|a month|\/month)/i,
    /(?:price|plan|subscription)[:\s]+\$(\d{1,4})(?:\.\d{2})?/i,
  ];
  for (const p of patterns) {
    const m = t.match(p);
    if (!m) continue;
    const cents = Math.round(Number(m[1]) * 100);
    if (cents >= 100 && cents <= 1_000_000) return cents;
  }
  return undefined;
}

export function stripMdDecorations(s: string) {
  return s
    .replace(/^\s*#{1,6}\s+/, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/^\s*[*_]+|[ *_]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

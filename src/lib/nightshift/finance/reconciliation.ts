import { parseCsv, serializeCsv } from "@/lib/platform/csv";
import type { LedgerEntry } from "@/lib/nightshift/types";
import { newId } from "@/lib/nightshift/ids";

/**
 * Bank/Stripe CSV importer, rule-based expense/revenue categorizer,
 * duplicate detector, and monthly P&L statement generator.
 */

export type LedgerCategory =
  | "subscription_revenue"
  | "service_revenue"
  | "refund"
  | "cloud_infra"
  | "ai_models"
  | "marketing_ads"
  | "software_saas"
  | "payroll_contractors"
  | "taxes_fees"
  | "other";

export interface CategorizedTransaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  kind: "revenue" | "expense";
  category: LedgerCategory;
  duplicateOf?: string;
}

export interface MonthlyPnlRow {
  month: string;
  revenue: number;
  expenses: number;
  net: number;
  byCategory: Record<LedgerCategory, number>;
}

const CATEGORY_RULES: Array<{ category: LedgerCategory; keywords: string[] }> = [
  { category: "refund", keywords: ["refund", "chargeback", "reversal"] },
  { category: "cloud_infra", keywords: ["neon", "fly.io", "aws", "vercel", "render", "cloudflare", "digitalocean"] },
  { category: "ai_models", keywords: ["openai", "anthropic", "openrouter", "groq", "gemini", "huggingface"] },
  { category: "marketing_ads", keywords: ["meta ads", "google ads", "facebook", "linkedin ads", "tiktok ads"] },
  { category: "software_saas", keywords: ["resend", "postmark", "stripe fee", "notion", "figma", "github", "slack"] },
  { category: "payroll_contractors", keywords: ["payroll", "gusto", "deel", "contractor", "upwork"] },
  { category: "taxes_fees", keywords: ["tax", "irs", "franchise", "filing fee", "state fee"] },
];

export function categorizeTransaction(description: string, amount: number): {
  kind: "revenue" | "expense";
  category: LedgerCategory;
} {
  const lower = description.toLowerCase();
  if (amount >= 0) {
    if (lower.includes("refund")) return { kind: "expense", category: "refund" };
    if (lower.includes("consulting") || lower.includes("setup")) {
      return { kind: "revenue", category: "service_revenue" };
    }
    return { kind: "revenue", category: "subscription_revenue" };
  }

  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      return { kind: "expense", category: rule.category };
    }
  }
  return { kind: "expense", category: "other" };
}

/** Parse a CSV bank/payout export and detect duplicates against existing ledger entries. */
export function importBankCsv(
  csvText: string,
  existingLedger: LedgerEntry[] = [],
): CategorizedTransaction[] {
  const parsed = parseCsv(csvText, { normalizeHeaders: true, maxRows: 2000 });
  const seenKeys = new Map<string, string>();
  for (const entry of existingLedger) {
    const k = `${entry.date}|${entry.kind}|${entry.amount.toFixed(2)}|${entry.label.toLowerCase()}`;
    seenKeys.set(k, entry.id);
  }

  const out: CategorizedTransaction[] = [];
  for (const row of parsed.rows) {
    const date = (row.date || row.created_at || row.posted_at || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const desc = row.description || row.label || row.memo || row.merchant || "Transaction";
    const rawAmt = Number((row.amount || row.net || row.total || "0").replace(/[$,]/g, ""));
    if (!Number.isFinite(rawAmt) || rawAmt === 0) continue;

    const { kind, category } = categorizeTransaction(desc, rawAmt);
    const absAmt = Math.abs(Number(rawAmt.toFixed(2)));
    const dedupKey = `${date}|${kind}|${absAmt.toFixed(2)}|${desc.toLowerCase()}`;
    const duplicateOf = seenKeys.get(dedupKey);
    const id = newId("tx");
    if (!duplicateOf) seenKeys.set(dedupKey, id);

    out.push({
      id,
      date,
      description: desc,
      amount: absAmt,
      kind,
      category,
      duplicateOf,
    });
  }

  return out;
}

export function buildMonthlyPnl(entries: LedgerEntry[]): MonthlyPnlRow[] {
  const map = new Map<string, MonthlyPnlRow>();

  for (const e of entries) {
    const month = e.date.slice(0, 7) || "unknown";
    let row = map.get(month);
    if (!row) {
      row = {
        month,
        revenue: 0,
        expenses: 0,
        net: 0,
        byCategory: {
          subscription_revenue: 0,
          service_revenue: 0,
          refund: 0,
          cloud_infra: 0,
          ai_models: 0,
          marketing_ads: 0,
          software_saas: 0,
          payroll_contractors: 0,
          taxes_fees: 0,
          other: 0,
        },
      };
      map.set(month, row);
    }

    const signed = e.kind === "revenue" ? e.amount : -e.amount;
    const { category } = categorizeTransaction(e.label, signed);
    row.byCategory[category] += e.amount;
    if (e.kind === "revenue") row.revenue += e.amount;
    else row.expenses += e.amount;
    row.net = Number((row.revenue - row.expenses).toFixed(2));
  }

  return [...map.values()].sort((a, b) => a.month.localeCompare(b.month));
}

export function exportPnlCsv(rows: MonthlyPnlRow[]): string {
  return serializeCsv(
    ["month", "revenue", "expenses", "net", "cloud_infra", "ai_models", "marketing_ads", "software_saas"],
    rows.map((r) => ({
      month: r.month,
      revenue: r.revenue.toFixed(2),
      expenses: r.expenses.toFixed(2),
      net: r.net.toFixed(2),
      cloud_infra: r.byCategory.cloud_infra.toFixed(2),
      ai_models: r.byCategory.ai_models.toFixed(2),
      marketing_ads: r.byCategory.marketing_ads.toFixed(2),
      software_saas: r.byCategory.software_saas.toFixed(2),
    })),
  );
}

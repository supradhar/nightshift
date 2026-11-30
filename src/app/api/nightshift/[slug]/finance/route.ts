import { error, handleError, json } from "@/lib/api";
import { v } from "@/lib/platform/validation";
import { getCurrentUser } from "@/lib/reviews/auth";
import { nightshift } from "@/lib/nightshift/store";
import { buildMonthlyPnl, importBankCsv } from "@/lib/nightshift/finance/reconciliation";
import { buildSensitivityMatrix, projectUnitEconomics } from "@/lib/nightshift/finance/unit-economics";

export const dynamic = "force-dynamic";

const ProjectionSchema = v.object({
  action: v.enumOf(["project", "import_csv"]).default("project"),
  startingCustomers: v.number().coerce().nonNegative().optional(),
  monthlyNewCustomers: v.number().coerce().nonNegative().optional(),
  monthlyGrowthRatePct: v.number().coerce().optional(),
  arpaUsd: v.number().coerce().positive().optional(),
  monthlyChurnPct: v.number().coerce().nonNegative().optional(),
  grossMarginPct: v.number().coerce().min(0).max(100).optional(),
  cacUsd: v.number().coerce().nonNegative().optional(),
  fixedMonthlyOpExUsd: v.number().coerce().nonNegative().optional(),
  startingCashUsd: v.number().coerce().optional(),
  months: v.number().coerce().int().min(1).max(36).optional(),
  csvText: v.string().optional(),
});

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser();
  if (!user) return error("Sign in required", 401);

  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company || company.userId !== user.id) return error("Company not found", 404);

  const pnl = buildMonthlyPnl(company.ledger ?? []);
  return json({ pnl });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser();
  if (!user) return error("Sign in required", 401);

  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company || company.userId !== user.id) return error("Company not found", 404);

  try {
    const body = ProjectionSchema.parse(await request.json());

    if (body.action === "import_csv") {
      const transactions = importBankCsv(body.csvText ?? "", company.ledger ?? []);
      return json({
        transactions,
        duplicateCount: transactions.filter((t) => Boolean(t.duplicateOf)).length,
      });
    }

    const input = {
      startingCustomers: body.startingCustomers ?? 5,
      monthlyNewCustomers: body.monthlyNewCustomers ?? 8,
      monthlyGrowthRatePct: body.monthlyGrowthRatePct ?? 12,
      arpaUsd: body.arpaUsd ?? 49,
      monthlyChurnPct: body.monthlyChurnPct ?? 3.5,
      grossMarginPct: body.grossMarginPct ?? 82,
      cacUsd: body.cacUsd ?? 65,
      fixedMonthlyOpExUsd: body.fixedMonthlyOpExUsd ?? 450,
      startingCashUsd: body.startingCashUsd ?? 5000,
      months: body.months ?? 12,
    };

    const projection = projectUnitEconomics(input);
    const sensitivity = buildSensitivityMatrix(input);
    return json({ projection, sensitivity });
  } catch (err) {
    return handleError(err);
  }
}

/**
 * Multi-month SaaS & service unit-economics projection model with cohort churn,
 * CAC payback, break-even detection, and pricing/churn sensitivity matrix.
 */

export interface UnitEconomicsInput {
  startingCustomers: number;
  monthlyNewCustomers: number;
  monthlyGrowthRatePct: number;
  arpaUsd: number;
  monthlyChurnPct: number;
  grossMarginPct: number;
  cacUsd: number;
  fixedMonthlyOpExUsd: number;
  startingCashUsd: number;
  months?: number;
}

export interface MonthlyProjectionRow {
  month: number;
  startingCustomers: number;
  newCustomers: number;
  churnedCustomers: number;
  endingCustomers: number;
  mrrUsd: number;
  arrUsd: number;
  grossProfitUsd: number;
  cacSpendUsd: number;
  opExUsd: number;
  netCashflowUsd: number;
  endingCashUsd: number;
}

export interface UnitEconomicsSummary {
  ltvUsd: number;
  ltvCacRatio: number;
  cacPaybackMonths: number | null;
  breakEvenMonth: number | null;
  runwayMonths: number | null;
  endingMrrUsd: number;
  endingArrUsd: number;
  endingCashUsd: number;
  rows: MonthlyProjectionRow[];
}

export interface SensitivityCell {
  priceUsd: number;
  churnPct: number;
  ltvCacRatio: number;
  endingMrrUsd: number;
}

/** Run a deterministic 12–36 month cohort revenue, cashflow, and runway projection. */
export function projectUnitEconomics(input: UnitEconomicsInput): UnitEconomicsSummary {
  const horizon = Math.max(1, Math.min(60, input.months ?? 12));
  const churnRate = Math.max(0, Math.min(1, input.monthlyChurnPct / 100));
  const grossMargin = Math.max(0, Math.min(1, input.grossMarginPct / 100));
  const growthRate = Math.max(-0.5, Math.min(2, input.monthlyGrowthRatePct / 100));

  let customers = Math.max(0, input.startingCustomers);
  let cash = input.startingCashUsd;
  let newPerMonth = Math.max(0, input.monthlyNewCustomers);
  let breakEvenMonth: number | null = null;
  let runwayMonths: number | null = null;

  const rows: MonthlyProjectionRow[] = [];

  for (let m = 1; m <= horizon; m++) {
    const startCust = customers;
    const churned = Math.round(startCust * churnRate);
    const acquired = Math.round(newPerMonth);
    const ending = Math.max(0, startCust - churned + acquired);

    const mrr = Number((ending * input.arpaUsd).toFixed(2));
    const arr = Number((mrr * 12).toFixed(2));
    const grossProfit = Number((mrr * grossMargin).toFixed(2));
    const cacSpend = Number((acquired * input.cacUsd).toFixed(2));
    const netCashflow = Number((grossProfit - cacSpend - input.fixedMonthlyOpExUsd).toFixed(2));
    cash = Number((cash + netCashflow).toFixed(2));

    if (breakEvenMonth === null && netCashflow >= 0) {
      breakEvenMonth = m;
    }
    if (runwayMonths === null && cash <= 0) {
      runwayMonths = m;
    }

    rows.push({
      month: m,
      startingCustomers: startCust,
      newCustomers: acquired,
      churnedCustomers: churned,
      endingCustomers: ending,
      mrrUsd: mrr,
      arrUsd: arr,
      grossProfitUsd: grossProfit,
      cacSpendUsd: cacSpend,
      opExUsd: input.fixedMonthlyOpExUsd,
      netCashflowUsd: netCashflow,
      endingCashUsd: cash,
    });

    customers = ending;
    newPerMonth = newPerMonth * (1 + growthRate);
  }

  const effectiveChurn = Math.max(0.005, churnRate);
  const grossMonthlyProfitPerCust = input.arpaUsd * grossMargin;
  const ltvUsd = Number((grossMonthlyProfitPerCust / effectiveChurn).toFixed(2));
  const ltvCacRatio = input.cacUsd > 0 ? Number((ltvUsd / input.cacUsd).toFixed(2)) : 0;
  const cacPaybackMonths =
    grossMonthlyProfitPerCust > 0 && input.cacUsd > 0
      ? Number((input.cacUsd / grossMonthlyProfitPerCust).toFixed(1))
      : null;

  const last = rows[rows.length - 1]!;
  return {
    ltvUsd,
    ltvCacRatio,
    cacPaybackMonths,
    breakEvenMonth,
    runwayMonths,
    endingMrrUsd: last.mrrUsd,
    endingArrUsd: last.arrUsd,
    endingCashUsd: last.endingCashUsd,
    rows,
  };
}

/** Build a price vs churn sensitivity grid around the baseline unit economics model. */
export function buildSensitivityMatrix(
  base: UnitEconomicsInput,
  priceMultipliers = [0.75, 1, 1.25, 1.5],
  churnDeltasPct = [-1.5, 0, 1.5, 3],
): SensitivityCell[] {
  const cells: SensitivityCell[] = [];
  for (const mult of priceMultipliers) {
    const priceUsd = Math.max(1, Math.round(base.arpaUsd * mult));
    for (const delta of churnDeltasPct) {
      const churnPct = Math.max(0.5, Number((base.monthlyChurnPct + delta).toFixed(1)));
      const sim = projectUnitEconomics({
        ...base,
        arpaUsd: priceUsd,
        monthlyChurnPct: churnPct,
      });
      cells.push({
        priceUsd,
        churnPct,
        ltvCacRatio: sim.ltvCacRatio,
        endingMrrUsd: sim.endingMrrUsd,
      });
    }
  }
  return cells;
}

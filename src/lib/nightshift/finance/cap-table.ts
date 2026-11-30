/**
 * Founder equity, SAFE conversion, option-pool shuffle, and exit waterfall simulator.
 */

export interface Shareholder {
  name: string;
  role: "founder" | "employee_pool" | "investor";
  shares: number;
}

export interface SafeNote {
  investor: string;
  principalUsd: number;
  valuationCapUsd: number;
  discountPct: number;
}

export interface RoundSimulationInput {
  shareholders: Shareholder[];
  safes: SafeNote[];
  newInvestmentUsd: number;
  preMoneyValuationUsd: number;
  targetOptionPoolPct: number;
}

export interface CapTableEntry {
  name: string;
  role: Shareholder["role"];
  shares: number;
  ownershipPct: number;
  impliedValueUsd: number;
}

export interface RoundSimulationResult {
  postMoneyValuationUsd: number;
  pricePerShareUsd: number;
  totalShares: number;
  founderDilutionPct: number;
  entries: CapTableEntry[];
}

export function simulatePricedRound(input: RoundSimulationInput): RoundSimulationResult {
  const existingShares = input.shareholders.reduce((s, sh) => s + Math.max(0, sh.shares), 0);
  if (existingShares <= 0) throw new Error("Existing cap table must have > 0 shares");

  const postMoney = Math.max(1, input.preMoneyValuationUsd + input.newInvestmentUsd);
  const newInvestorPct = input.newInvestmentUsd / postMoney;

  // Estimate SAFE ownership share at their effective conversion price.
  let safePctTotal = 0;
  const safeSharesList: Array<{ name: string; pct: number }> = [];
  for (const safe of input.safes) {
    const discountMult = 1 - Math.max(0, Math.min(50, safe.discountPct)) / 100;
    const discountedVal = input.preMoneyValuationUsd * discountMult;
    const effectiveVal = Math.min(safe.valuationCapUsd || discountedVal, discountedVal);
    const pct = effectiveVal > 0 ? safe.principalUsd / (effectiveVal + input.newInvestmentUsd) : 0;
    safePctTotal += pct;
    safeSharesList.push({ name: safe.investor, pct });
  }

  const targetPoolFraction = Math.max(0, Math.min(0.35, input.targetOptionPoolPct / 100));
  const currentPoolShares = input.shareholders
    .filter((s) => s.role === "employee_pool")
    .reduce((sum, s) => sum + s.shares, 0);

  const nonPoolExistingShares = existingShares - currentPoolShares;
  const remainingFraction = Math.max(0.05, 1 - newInvestorPct - safePctTotal - targetPoolFraction);
  const totalShares = Math.round(nonPoolExistingShares / remainingFraction);

  const pricePerShareUsd = Number((postMoney / totalShares).toFixed(4));
  const entries: CapTableEntry[] = [];

  for (const sh of input.shareholders) {
    if (sh.role === "employee_pool") continue;
    const pct = Number(((sh.shares / totalShares) * 100).toFixed(2));
    entries.push({
      name: sh.name,
      role: sh.role,
      shares: sh.shares,
      ownershipPct: pct,
      impliedValueUsd: Math.round(sh.shares * pricePerShareUsd),
    });
  }

  const poolShares = Math.max(currentPoolShares, Math.round(totalShares * targetPoolFraction));
  if (poolShares > 0) {
    entries.push({
      name: "Employee Option Pool",
      role: "employee_pool",
      shares: poolShares,
      ownershipPct: Number(((poolShares / totalShares) * 100).toFixed(2)),
      impliedValueUsd: Math.round(poolShares * pricePerShareUsd),
    });
  }

  for (const s of safeSharesList) {
    const shares = Math.round(totalShares * s.pct);
    entries.push({
      name: `${s.name} (SAFE)`,
      role: "investor",
      shares,
      ownershipPct: Number(((shares / totalShares) * 100).toFixed(2)),
      impliedValueUsd: Math.round(shares * pricePerShareUsd),
    });
  }

  if (input.newInvestmentUsd > 0) {
    const leadShares = Math.round(totalShares * newInvestorPct);
    entries.push({
      name: "Series Lead Investor",
      role: "investor",
      shares: leadShares,
      ownershipPct: Number(((leadShares / totalShares) * 100).toFixed(2)),
      impliedValueUsd: Math.round(leadShares * pricePerShareUsd),
    });
  }

  const founderBeforePct =
    (input.shareholders.filter((s) => s.role === "founder").reduce((sum, s) => sum + s.shares, 0) /
      existingShares) *
    100;
  const founderAfterPct = entries
    .filter((e) => e.role === "founder")
    .reduce((sum, e) => sum + e.ownershipPct, 0);

  return {
    postMoneyValuationUsd: postMoney,
    pricePerShareUsd,
    totalShares,
    founderDilutionPct: Number(Math.max(0, founderBeforePct - founderAfterPct).toFixed(2)),
    entries,
  };
}

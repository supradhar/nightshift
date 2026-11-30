/**
 * OKR & KPI progress tracker computing attainment percentages, RAG status,
 * and end-of-period linear pacing forecasts.
 */

export interface KpiTarget {
  id: string;
  name: string;
  unit: "usd" | "count" | "pct";
  baseline: number;
  current: number;
  target: number;
  higherIsBetter?: boolean;
}

export interface KpiProgress {
  id: string;
  name: string;
  attainmentPct: number;
  projectedEndValue: number;
  status: "on_track" | "at_risk" | "off_track";
}

export function evaluateKpiProgress(kpi: KpiTarget, elapsedPeriodFraction = 0.5): KpiProgress {
  const higher = kpi.higherIsBetter ?? true;
  const span = higher ? kpi.target - kpi.baseline : kpi.baseline - kpi.target;
  const delta = higher ? kpi.current - kpi.baseline : kpi.baseline - kpi.current;
  const rawPct = span > 0 ? Math.round((delta / span) * 100) : kpi.current >= kpi.target ? 100 : 0;
  const attainmentPct = Math.max(0, Math.min(200, rawPct));

  const frac = Math.max(0.05, Math.min(1, elapsedPeriodFraction));
  const projectedEndValue = Number((kpi.baseline + delta / frac).toFixed(2));
  const expectedPct = Math.round(frac * 100);
  const status =
    attainmentPct >= expectedPct - 10
      ? "on_track"
      : attainmentPct >= expectedPct - 30
        ? "at_risk"
        : "off_track";

  return {
    id: kpi.id,
    name: kpi.name,
    attainmentPct,
    projectedEndValue,
    status,
  };
}

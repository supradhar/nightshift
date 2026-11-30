/**
 * Statistical & time-series helper functions: percentiles, moving averages,
 * exponential smoothing, linear regression trend, and z-score outlier detection.
 */

export function mean(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((s, v) => s + v, 0) / values.length;
}

export function standardDeviation(values: number[]): number {
  if (values.length < 2) return 0;
  const avg = mean(values);
  const variance = values.reduce((s, v) => s + (v - avg) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

export function percentileValue(values: number[], pct: number): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((pct / 100) * sorted.length) - 1));
  return sorted[idx] ?? 0;
}

export function rollingMovingAverage(series: number[], windowSize = 3): number[] {
  const w = Math.max(1, windowSize);
  return series.map((_, idx) => {
    const start = Math.max(0, idx - w + 1);
    const slice = series.slice(start, idx + 1);
    return Number(mean(slice).toFixed(2));
  });
}

export function exponentialMovingAverage(series: number[], alpha = 0.3): number[] {
  if (!series.length) return [];
  const a = Math.max(0.01, Math.min(1, alpha));
  const out: number[] = [series[0]!];
  for (let i = 1; i < series.length; i++) {
    const prev = out[i - 1]!;
    out.push(Number((a * series[i]! + (1 - a) * prev).toFixed(2)));
  }
  return out;
}

export function linearTrendSlope(series: number[]): { slope: number; intercept: number } {
  const n = series.length;
  if (n < 2) return { slope: 0, intercept: series[0] ?? 0 };
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (let i = 0; i < n; i++) {
    sumX += i;
    sumY += series[i]!;
    sumXY += i * series[i]!;
    sumXX += i * i;
  }
  const denom = n * sumXX - sumX * sumX;
  if (denom === 0) return { slope: 0, intercept: mean(series) };
  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;
  return { slope: Number(slope.toFixed(4)), intercept: Number(intercept.toFixed(4)) };
}

export function detectZScoreOutliers(series: number[], threshold = 2.0): Array<{ index: number; value: number; zScore: number }> {
  const avg = mean(series);
  const sd = standardDeviation(series);
  if (sd === 0) return [];
  const outliers: Array<{ index: number; value: number; zScore: number }> = [];
  series.forEach((value, index) => {
    const zScore = Number(((value - avg) / sd).toFixed(2));
    if (Math.abs(zScore) >= threshold) {
      outliers.push({ index, value, zScore });
    }
  });
  return outliers;
}

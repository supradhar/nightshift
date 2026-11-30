import { promises as fs } from "node:fs";
import path from "node:path";
import { dataDir } from "@/lib/json-db";
import { newId } from "@/lib/nightshift/ids";
import { evaluateAbSignificance, type AbSignificanceResult } from "@/lib/reviews/analytics/campaigns";

/**
 * Growth experiment backlog with ICE prioritization, sample-size calculator,
 * and A/B test winner evaluation for Nightshift companies.
 */

export interface GrowthExperiment {
  id: string;
  hypothesis: string;
  metric: string;
  variantA: string;
  variantB: string;
  impact: number;
  confidence: number;
  effort: number;
  iceScore: number;
  status: "proposed" | "running" | "completed";
  viewsA: number;
  conversionsA: number;
  viewsB: number;
  conversionsB: number;
  createdAt: string;
}

function filePath(slug: string): string {
  return path.join(dataDir(), "apps", slug, "growth-experiments.json");
}

async function readExperiments(slug: string): Promise<GrowthExperiment[]> {
  try {
    const raw = await fs.readFile(filePath(slug), "utf8");
    const parsed = JSON.parse(raw) as { experiments?: GrowthExperiment[] };
    return parsed.experiments ?? [];
  } catch {
    return [];
  }
}

async function writeExperiments(slug: string, experiments: GrowthExperiment[]): Promise<void> {
  const file = filePath(slug);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify({ experiments }, null, 2), "utf8");
  await fs.rename(tmp, file);
}

/** Compute ICE priority score: (Impact * Confidence) / Effort, scaled 0..100. */
export function computeIceScore(impact: number, confidence: number, effort: number): number {
  const i = Math.max(1, Math.min(10, impact));
  const c = Math.max(1, Math.min(10, confidence));
  const e = Math.max(1, Math.min(10, effort));
  return Number(((i * c) / e).toFixed(2));
}

/** Estimate required sample size per variant (95% confidence, 80% power) for conversion lift. */
export function requiredSampleSizePerVariant(baselineRate: number, minimumDetectableRelativeLift: number): number {
  const p1 = Math.max(0.005, Math.min(0.95, baselineRate));
  const p2 = Math.max(0.005, Math.min(0.99, p1 * (1 + minimumDetectableRelativeLift)));
  const delta = Math.abs(p2 - p1);
  if (delta <= 0.0001) return 10_000;
  const pBar = (p1 + p2) / 2;
  const zAlpha = 1.96;
  const zBeta = 0.84;
  const n =
    (zAlpha * Math.sqrt(2 * pBar * (1 - pBar)) + zBeta * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2))) ** 2 /
    delta ** 2;
  return Math.ceil(n);
}

export function evaluateExperimentResult(exp: GrowthExperiment): AbSignificanceResult {
  return evaluateAbSignificance({
    viewsA: exp.viewsA,
    clicksA: exp.conversionsA,
    viewsB: exp.viewsB,
    clicksB: exp.conversionsB,
  });
}

export const growthExperiments = {
  async list(slug: string): Promise<GrowthExperiment[]> {
    const items = await readExperiments(slug);
    return [...items].sort((a, b) => b.iceScore - a.iceScore);
  },

  async create(
    slug: string,
    input: {
      hypothesis: string;
      metric: string;
      variantA: string;
      variantB: string;
      impact: number;
      confidence: number;
      effort: number;
    },
  ): Promise<GrowthExperiment> {
    const items = await readExperiments(slug);
    const exp: GrowthExperiment = {
      id: newId("exp"),
      hypothesis: input.hypothesis.trim(),
      metric: input.metric.trim(),
      variantA: input.variantA.trim(),
      variantB: input.variantB.trim(),
      impact: Math.max(1, Math.min(10, input.impact)),
      confidence: Math.max(1, Math.min(10, input.confidence)),
      effort: Math.max(1, Math.min(10, input.effort)),
      iceScore: computeIceScore(input.impact, input.confidence, input.effort),
      status: "running",
      viewsA: 0,
      conversionsA: 0,
      viewsB: 0,
      conversionsB: 0,
      createdAt: new Date().toISOString(),
    };
    items.unshift(exp);
    await writeExperiments(slug, items);
    return exp;
  },

  async recordMetrics(
    slug: string,
    expId: string,
    patch: { viewsA: number; conversionsA: number; viewsB: number; conversionsB: number },
  ): Promise<GrowthExperiment | null> {
    const items = await readExperiments(slug);
    const exp = items.find((e) => e.id === expId);
    if (!exp) return null;
    exp.viewsA = Math.max(0, patch.viewsA);
    exp.conversionsA = Math.max(0, patch.conversionsA);
    exp.viewsB = Math.max(0, patch.viewsB);
    exp.conversionsB = Math.max(0, patch.conversionsB);
    const evalRes = evaluateExperimentResult(exp);
    if (evalRes.significant95) exp.status = "completed";
    await writeExperiments(slug, items);
    return exp;
  },
};

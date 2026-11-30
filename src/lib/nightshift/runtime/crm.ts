import { promises as fs } from "node:fs";
import path from "node:path";
import { dataDir } from "@/lib/json-db";
import { newId } from "@/lib/nightshift/ids";
import { DEAL_STAGES, type DealStage } from "./constants";

export { DEAL_STAGES, type DealStage };

/**
 * Per-company CRM deal pipeline, lead scoring, stage probability weighting,
 * and activity timeline persistence.
 */

export const STAGE_WEIGHTS: Record<DealStage, number> = {
  lead: 0.1,
  qualified: 0.25,
  proposal: 0.5,
  negotiation: 0.75,
  won: 1.0,
  lost: 0,
};

export interface CrmNote {
  id: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface CrmDeal {
  id: string;
  title: string;
  contactName: string;
  contactEmail: string;
  companyName: string;
  valueUsd: number;
  stage: DealStage;
  score: number;
  owner: string;
  nextFollowUpDate?: string;
  notes: CrmNote[];
  createdAt: string;
  updatedAt: string;
}

export interface PipelineSummary {
  totalDeals: number;
  openDeals: number;
  wonDeals: number;
  lostDeals: number;
  rawOpenPipelineUsd: number;
  weightedPipelineUsd: number;
  closedWonUsd: number;
  winRatePct: number | null;
  byStage: Array<{ stage: DealStage; count: number; totalUsd: number; weightedUsd: number }>;
  overdueFollowUps: CrmDeal[];
}

function filePath(slug: string): string {
  return path.join(dataDir(), "apps", slug, "runtime-crm.json");
}

async function readDeals(slug: string): Promise<CrmDeal[]> {
  try {
    const raw = await fs.readFile(filePath(slug), "utf8");
    const parsed = JSON.parse(raw) as { deals?: CrmDeal[] };
    return parsed.deals ?? [];
  } catch {
    return [];
  }
}

async function writeDeals(slug: string, deals: CrmDeal[]): Promise<void> {
  const file = filePath(slug);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify({ deals }, null, 2), "utf8");
  await fs.rename(tmp, file);
}

/** Deterministic 0–100 lead score based on deal value, stage, contact completeness, and engagement. */
export function computeLeadScore(input: {
  contactEmail: string;
  companyName: string;
  valueUsd: number;
  stage: DealStage;
  notesCount: number;
}): number {
  let score = 15;
  if (input.contactEmail.includes("@")) {
    const domain = input.contactEmail.split("@")[1]?.toLowerCase() ?? "";
    const freeDomains = new Set(["gmail.com", "yahoo.com", "hotmail.com", "outlook.com"]);
    score += freeDomains.has(domain) ? 8 : 20;
  }
  if (input.companyName.trim().length >= 2) score += 10;
  if (input.valueUsd >= 500) score += 15;
  else if (input.valueUsd >= 100) score += 8;
  score += Math.round(STAGE_WEIGHTS[input.stage] * 30);
  score += Math.min(10, input.notesCount * 3);
  return Math.max(0, Math.min(100, score));
}

export function summarizePipeline(deals: CrmDeal[], todayIso = new Date().toISOString().slice(0, 10)): PipelineSummary {
  const byStage = DEAL_STAGES.map((stage) => {
    const items = deals.filter((d) => d.stage === stage);
    const totalUsd = items.reduce((s, d) => s + d.valueUsd, 0);
    const weightedUsd = Math.round(totalUsd * STAGE_WEIGHTS[stage]);
    return { stage, count: items.length, totalUsd, weightedUsd };
  });

  const open = deals.filter((d) => d.stage !== "won" && d.stage !== "lost");
  const won = deals.filter((d) => d.stage === "won");
  const lost = deals.filter((d) => d.stage === "lost");
  const closedCount = won.length + lost.length;

  const overdueFollowUps = open.filter(
    (d) => d.nextFollowUpDate && d.nextFollowUpDate < todayIso,
  );

  return {
    totalDeals: deals.length,
    openDeals: open.length,
    wonDeals: won.length,
    lostDeals: lost.length,
    rawOpenPipelineUsd: open.reduce((s, d) => s + d.valueUsd, 0),
    weightedPipelineUsd: open.reduce((s, d) => s + Math.round(d.valueUsd * STAGE_WEIGHTS[d.stage]), 0),
    closedWonUsd: won.reduce((s, d) => s + d.valueUsd, 0),
    winRatePct: closedCount > 0 ? Math.round((won.length / closedCount) * 100) : null,
    byStage,
    overdueFollowUps,
  };
}

export const companyCrm = {
  async listDeals(slug: string): Promise<CrmDeal[]> {
    const deals = await readDeals(slug);
    return [...deals].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async createDeal(
    slug: string,
    input: {
      title: string;
      contactName: string;
      contactEmail: string;
      companyName?: string;
      valueUsd: number;
      stage?: DealStage;
      owner?: string;
      nextFollowUpDate?: string;
    },
  ): Promise<CrmDeal> {
    const deals = await readDeals(slug);
    const ts = new Date().toISOString();
    const stage = input.stage ?? "lead";
    const companyName = (input.companyName ?? "").trim();
    const deal: CrmDeal = {
      id: newId("deal"),
      title: input.title.trim(),
      contactName: input.contactName.trim(),
      contactEmail: input.contactEmail.trim().toLowerCase(),
      companyName,
      valueUsd: Math.max(0, Number(input.valueUsd) || 0),
      stage,
      score: computeLeadScore({
        contactEmail: input.contactEmail,
        companyName,
        valueUsd: input.valueUsd,
        stage,
        notesCount: 0,
      }),
      owner: (input.owner ?? "Founder").trim(),
      nextFollowUpDate: input.nextFollowUpDate?.trim() || undefined,
      notes: [],
      createdAt: ts,
      updatedAt: ts,
    };
    deals.unshift(deal);
    await writeDeals(slug, deals);
    return deal;
  },

  async updateStage(slug: string, dealId: string, stage: DealStage): Promise<CrmDeal | null> {
    const deals = await readDeals(slug);
    const deal = deals.find((d) => d.id === dealId);
    if (!deal) return null;
    deal.stage = stage;
    deal.score = computeLeadScore({
      contactEmail: deal.contactEmail,
      companyName: deal.companyName,
      valueUsd: deal.valueUsd,
      stage,
      notesCount: deal.notes.length,
    });
    deal.updatedAt = new Date().toISOString();
    await writeDeals(slug, deals);
    return deal;
  },

  async addNote(slug: string, dealId: string, author: string, text: string): Promise<CrmDeal | null> {
    const deals = await readDeals(slug);
    const deal = deals.find((d) => d.id === dealId);
    if (!deal) return null;
    deal.notes.unshift({
      id: newId("note"),
      author: author.trim() || "Operator",
      text: text.trim(),
      createdAt: new Date().toISOString(),
    });
    deal.score = computeLeadScore({
      contactEmail: deal.contactEmail,
      companyName: deal.companyName,
      valueUsd: deal.valueUsd,
      stage: deal.stage,
      notesCount: deal.notes.length,
    });
    deal.updatedAt = new Date().toISOString();
    await writeDeals(slug, deals);
    return deal;
  },
};

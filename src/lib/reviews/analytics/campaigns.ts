import { createJsonDb } from "@/lib/json-db";
import { newId } from "@/lib/nightshift/ids";
import { auditReviewGatingCompliance } from "@/lib/nightshift/intelligence/guardrails";
import { buildCampaignTrackingUrl, type CampaignChannel } from "./campaign-utils";

export { buildCampaignTrackingUrl, type CampaignChannel };

/**
 * TapReview attribution link builder, A/B tagline significance calculator,
 * and campaign store.
 */

export interface ReviewCampaign {
  id: string;
  userId: string;
  locationId: string;
  name: string;
  channel: CampaignChannel;
  sourceTag: string;
  variantA: string;
  variantB: string;
  active: boolean;
  createdAt: string;
}

interface CampaignStoreShape {
  campaigns: ReviewCampaign[];
}

const campaignDb = createJsonDb<CampaignStoreShape>("tapreview-campaigns.json", () => ({ campaigns: [] }));

export interface AbSignificanceResult {
  rateA: number;
  rateB: number;
  liftPct: number;
  zScore: number;
  significant95: boolean;
  winner: "A" | "B" | "inconclusive";
}

/**
 * Evaluate two-proportion z-test significance between variant A and B click rates.
 */
export function evaluateAbSignificance(input: {
  viewsA: number;
  clicksA: number;
  viewsB: number;
  clicksB: number;
}): AbSignificanceResult {
  const { viewsA, clicksA, viewsB, clicksB } = input;
  if (viewsA <= 0 || viewsB <= 0) {
    return { rateA: 0, rateB: 0, liftPct: 0, zScore: 0, significant95: false, winner: "inconclusive" };
  }
  const pA = clicksA / viewsA;
  const pB = clicksB / viewsB;
  const pooled = (clicksA + clicksB) / (viewsA + viewsB);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / viewsA + 1 / viewsB));
  const zScore = se > 0 ? Number(((pB - pA) / se).toFixed(3)) : 0;
  const significant95 = Math.abs(zScore) >= 1.96;
  const liftPct = pA > 0 ? Number((((pB - pA) / pA) * 100).toFixed(1)) : 0;

  let winner: "A" | "B" | "inconclusive" = "inconclusive";
  if (significant95) {
    winner = pB > pA ? "B" : "A";
  }

  return {
    rateA: Number((pA * 100).toFixed(1)),
    rateB: Number((pB * 100).toFixed(1)),
    liftPct,
    zScore,
    significant95,
    winner,
  };
}

export const reviewCampaignStore = {
  async listForUser(userId: string): Promise<ReviewCampaign[]> {
    const d = await campaignDb.read();
    return d.campaigns.filter((c) => c.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async create(input: Omit<ReviewCampaign, "id" | "createdAt" | "active">): Promise<ReviewCampaign> {
    const auditA = auditReviewGatingCompliance({ hasGoogleLinkOnLowRatingScreen: true, copyText: input.variantA });
    const auditB = auditReviewGatingCompliance({ hasGoogleLinkOnLowRatingScreen: true, copyText: input.variantB });
    if (!auditA.compliant || !auditB.compliant) {
      throw new Error([...auditA.issues, ...auditB.issues].join(" "));
    }
    return campaignDb.update((d) => {
      const created: ReviewCampaign = {
        ...input,
        id: newId("cmp"),
        active: true,
        createdAt: new Date().toISOString(),
      };
      d.campaigns.unshift(created);
      return created;
    });
  },

  async toggle(userId: string, id: string, active: boolean): Promise<boolean> {
    return campaignDb.update((d) => {
      const c = d.campaigns.find((x) => x.id === id && x.userId === userId);
      if (!c) return false;
      c.active = active;
      return true;
    });
  },
};

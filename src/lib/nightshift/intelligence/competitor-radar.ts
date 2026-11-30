/**
 * Automated competitor pricing/positioning radar and switching-wedge scorer.
 */

export interface CompetitorSnapshot {
  id: string;
  name: string;
  domain: string;
  entryPriceUsd: number;
  proPriceUsd: number;
  setupMinutes: number;
  selfServe: boolean;
  openApi: boolean;
  painComplaints: string[];
}

export interface WedgeOpportunity {
  competitorName: string;
  priceAdvantagePct: number;
  speedAdvantage: string;
  topPainToTarget: string;
  recommendedHeadline: string;
}

export function analyzeCompetitiveWedges(
  ourName: string,
  ourEntryPriceUsd: number,
  competitors: CompetitorSnapshot[],
): WedgeOpportunity[] {
  return competitors.map((comp) => {
    const priceDiff = comp.entryPriceUsd > 0
      ? Math.round(((comp.entryPriceUsd - ourEntryPriceUsd) / comp.entryPriceUsd) * 100)
      : 0;
    const speedAdvantage = comp.setupMinutes > 30
      ? `Set up in 2 minutes vs ${comp.setupMinutes} minutes on ${comp.name}`
      : `Built-in automation without manual glue`;
    const topPain = comp.painComplaints[0] ?? "Complex onboarding and hidden seat minimums";

    const recommendedHeadline =
      priceDiff > 15
        ? `Switch from ${comp.name}: save ${priceDiff}% and launch in 2 minutes`
        : `${ourName} vs ${comp.name}: zero bloat, self-serve from day one`;

    return {
      competitorName: comp.name,
      priceAdvantagePct: priceDiff,
      speedAdvantage,
      topPainToTarget: topPain,
      recommendedHeadline,
    };
  });
}

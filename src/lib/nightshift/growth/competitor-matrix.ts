/**
 * Structured competitive comparison matrix and sales battlecard generator.
 */

export interface CompetitorProfile {
  name: string;
  monthlyPriceUsd: number;
  strengths: string[];
  weaknesses: string[];
  features: Record<string, boolean | string>;
}

export interface BattlecardReport {
  companyName: string;
  competitorCount: number;
  featureKeys: string[];
  matrixMarkdown: string;
  objectionHandlers: Array<{ objection: string; counter: string }>;
}

export function buildCompetitorBattlecard(
  companyName: string,
  ourPriceUsd: number,
  ourFeatures: Record<string, boolean | string>,
  competitors: CompetitorProfile[],
): BattlecardReport {
  const allKeys = new Set<string>(Object.keys(ourFeatures));
  for (const c of competitors) {
    for (const k of Object.keys(c.features)) allKeys.add(k);
  }
  const featureKeys = [...allKeys];

  const headers = ["Capability", `${companyName} ($${ourPriceUsd}/mo)`, ...competitors.map((c) => `${c.name} ($${c.monthlyPriceUsd}/mo)`)];
  const sep = headers.map(() => "---");
  const rows: string[][] = [];

  for (const key of featureKeys) {
    const fmt = (val: boolean | string | undefined) =>
      val === true ? "Yes" : val === false || val === undefined ? "No" : String(val);
    rows.push([key, fmt(ourFeatures[key]), ...competitors.map((c) => fmt(c.features[key]))]);
  }

  const tableLines = [
    `| ${headers.join(" | ")} |`,
    `| ${sep.join(" | ")} |`,
    ...rows.map((r) => `| ${r.join(" | ")} |`),
  ];

  const objectionHandlers = competitors.map((c) => ({
    objection: `We already use ${c.name}.`,
    counter: `${c.name} charges $${c.monthlyPriceUsd}/mo and often falls short on ${c.weaknesses[0] ?? "setup speed"}. ${companyName} delivers ${featureKeys.slice(0, 2).join(" & ")} out of the box at $${ourPriceUsd}/mo.`,
  }));

  const matrixMarkdown = [
    `# ${companyName} Competitive Matrix`,
    "",
    ...tableLines,
    "",
    "## Sales Objection Playbook",
    ...objectionHandlers.map((o) => `- **Objection:** "${o.objection}"\n  **Response:** ${o.counter}`),
  ].join("\n");

  return {
    companyName,
    competitorCount: competitors.length,
    featureKeys,
    matrixMarkdown,
    objectionHandlers,
  };
}

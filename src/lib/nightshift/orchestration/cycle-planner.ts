import type { AgentKey, AgentTask, TierKey } from "@/lib/nightshift/types";
import { TIER_BY_KEY } from "@/lib/nightshift/tiers";

/**
 * Dependency-aware 9-agent cycle execution planner and partial-cycle recovery engine.
 */

export interface CycleStage {
  stageIndex: number;
  name: string;
  agents: AgentKey[];
  dependsOnStage?: number;
}

export const CYCLE_STAGES: CycleStage[] = [
  { stageIndex: 0, name: "Strategy", agents: ["ceo"] },
  { stageIndex: 1, name: "Market Intelligence", agents: ["research", "competitors"], dependsOnStage: 0 },
  { stageIndex: 2, name: "Distribution & Ops", agents: ["social", "outreach", "support", "ads"], dependsOnStage: 1 },
  { stageIndex: 3, name: "Finance & Engineering", agents: ["finance", "engineer"], dependsOnStage: 2 },
];

export interface CyclePlan {
  tier: TierKey;
  includedAgents: AgentKey[];
  skippedAgents: AgentKey[];
  stages: CycleStage[];
  estimatedCredits: number;
  affordable: boolean;
}

/** Build a cycle execution plan respecting tier entitlements and remaining credits. */
export function planAgentCycle(input: {
  tier: TierKey;
  creditsRemaining: number;
  unlimited?: boolean;
  completedRecently?: AgentKey[];
}): CyclePlan {
  const tierDef = TIER_BY_KEY[input.tier];
  const completedSet = new Set(input.completedRecently ?? []);
  const skippedAgents: AgentKey[] = [];
  const stages: CycleStage[] = [];
  const includedAgents: AgentKey[] = [];

  for (const stage of CYCLE_STAGES) {
    const active: AgentKey[] = [];
    for (const agent of stage.agents) {
      if (agent === "ads" && !tierDef.ads && !input.unlimited) {
        skippedAgents.push(agent);
        continue;
      }
      if (completedSet.has(agent)) {
        skippedAgents.push(agent);
        continue;
      }
      active.push(agent);
      includedAgents.push(agent);
    }
    if (active.length) {
      stages.push({ ...stage, agents: active });
    }
  }

  const estimatedCredits = includedAgents.length;
  const affordable = Boolean(input.unlimited) || input.creditsRemaining >= estimatedCredits;

  return {
    tier: input.tier,
    includedAgents,
    skippedAgents,
    stages,
    estimatedCredits,
    affordable,
  };
}

/** Identify agents that failed or never completed in the latest cycle window for targeted retry. */
export function computeCycleRecoveryAgents(
  recentTasks: AgentTask[],
  windowStartIso: string,
  tier: TierKey,
): AgentKey[] {
  const windowMs = Date.parse(windowStartIso);
  const doneInWindow = new Set<AgentKey>();

  for (const t of recentTasks) {
    if (Date.parse(t.startedAt) >= windowMs && t.status === "done") {
      doneInWindow.add(t.agent);
    }
  }

  const fullPlan = planAgentCycle({
    tier,
    creditsRemaining: 999,
    unlimited: true,
    completedRecently: [...doneInWindow],
  });
  return fullPlan.includedAgents;
}

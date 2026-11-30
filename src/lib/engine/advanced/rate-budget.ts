/**
 * Per-workflow execution budget & safety guardrails preventing runaway loops,
 * excessive HTTP fan-outs, or email floods inside FlowForge automations.
 */

export interface WorkflowBudgetPolicy {
  maxRunsPerHour: number;
  maxHttpCallsPerDay: number;
  maxEmailsPerDay: number;
}

export const DEFAULT_WORKFLOW_BUDGET: WorkflowBudgetPolicy = {
  maxRunsPerHour: 60,
  maxHttpCallsPerDay: 1000,
  maxEmailsPerDay: 200,
};

interface BudgetCounter {
  runsTimestamps: number[];
  httpDay: string;
  httpCount: number;
  emailDay: string;
  emailCount: number;
}

export class WorkflowRateBudget {
  private readonly map = new Map<string, BudgetCounter>();

  checkAndConsumeRun(
    workflowId: string,
    stepCounts: { http: number; email: number },
    policy: WorkflowBudgetPolicy = DEFAULT_WORKFLOW_BUDGET,
    nowMs = Date.now(),
  ): { allowed: boolean; reason?: string } {
    const day = new Date(nowMs).toISOString().slice(0, 10);
    const hourCutoff = nowMs - 3_600_000;
    const entry = this.map.get(workflowId) ?? {
      runsTimestamps: [],
      httpDay: day,
      httpCount: 0,
      emailDay: day,
      emailCount: 0,
    };

    entry.runsTimestamps = entry.runsTimestamps.filter((t) => t > hourCutoff);
    if (entry.httpDay !== day) {
      entry.httpDay = day;
      entry.httpCount = 0;
    }
    if (entry.emailDay !== day) {
      entry.emailDay = day;
      entry.emailCount = 0;
    }

    if (entry.runsTimestamps.length >= policy.maxRunsPerHour) {
      this.map.set(workflowId, entry);
      return { allowed: false, reason: `Exceeded hourly run cap (${policy.maxRunsPerHour}/hr)` };
    }
    if (entry.httpCount + stepCounts.http > policy.maxHttpCallsPerDay) {
      this.map.set(workflowId, entry);
      return { allowed: false, reason: `Exceeded daily HTTP call budget (${policy.maxHttpCallsPerDay}/day)` };
    }
    if (entry.emailCount + stepCounts.email > policy.maxEmailsPerDay) {
      this.map.set(workflowId, entry);
      return { allowed: false, reason: `Exceeded daily email budget (${policy.maxEmailsPerDay}/day)` };
    }

    entry.runsTimestamps.push(nowMs);
    entry.httpCount += stepCounts.http;
    entry.emailCount += stepCounts.email;
    this.map.set(workflowId, entry);
    return { allowed: true };
  }

  reset(workflowId?: string): void {
    if (workflowId) this.map.delete(workflowId);
    else this.map.clear();
  }
}

export const workflowRateBudget = new WorkflowRateBudget();

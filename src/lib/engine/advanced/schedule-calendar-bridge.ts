import type { Workflow } from "@/lib/engine/types";
import { buildIcsFeed, type CalendarEventItem } from "@/lib/platform/schedule-calendar";
import { explainCron, nextCronRuns } from "./cron";

/**
 * Exports upcoming scheduled FlowForge workflow triggers as an RFC-5545 .ics calendar feed.
 */

export function buildWorkflowScheduleIcs(workflows: Workflow[], runsPerWorkflow = 5): string {
  const events: CalendarEventItem[] = [];

  for (const wf of workflows) {
    if (!wf.enabled || wf.trigger.type !== "schedule") continue;
    let upcoming: Date[] = [];
    let desc = wf.description || wf.name;
    try {
      upcoming = nextCronRuns(wf.trigger.cron, runsPerWorkflow);
      desc = `${explainCron(wf.trigger.cron)} (${wf.steps.length} steps)`;
    } catch {
      continue;
    }

    for (const runDate of upcoming) {
      const endDate = new Date(runDate.getTime() + 5 * 60_000);
      events.push({
        uid: `${wf.id}-${runDate.getTime()}@flowforge.local`,
        summary: `[FlowForge] ${wf.name}`,
        description: desc,
        startIso: runDate.toISOString(),
        endIso: endDate.toISOString(),
      });
    }
  }

  return buildIcsFeed("FlowForge Scheduled Workflows", events);
}

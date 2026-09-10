import { Cron } from "croner";
import { nightshift } from "./store";
import { localClock, runCycle, runEveningSummary } from "./runner";

interface State {
  job: Cron;
  startedAt: string;
}

const EVENING_HOUR = 18;

// Global singleton so dev-mode HMR never spawns duplicate jobs.
const g = globalThis as unknown as { __nightshiftScheduler?: State };

/** Hourly tick: starts the nightly cycle or the evening summary for companies whose local hour matches. */
async function tick() {
  const companies = await nightshift.allCompanies();
  for (const c of companies) {
    const { date, hour } = localClock(c.timezone);
    try {
      if (hour === c.runHour && c.lastCycleDate !== date) {
        await runCycle(c.id, "schedule");
      } else if (hour === EVENING_HOUR && c.lastSummaryDate !== date && c.lastCycleAt) {
        await runEveningSummary(c.id, "schedule");
      }
    } catch (err) {
      console.error(`[nightshift] scheduled work failed for ${c.name}:`, err);
    }
  }
}

export async function startNightshiftScheduler() {
  if (g.__nightshiftScheduler) return;
  await nightshift.failStaleTasks().catch(() => undefined);
  const job = new Cron("0 * * * *", { protect: true }, () => tick().catch((err) => console.error("[nightshift] tick failed:", err)));
  g.__nightshiftScheduler = { job, startedAt: new Date().toISOString() };
}

export function nightshiftSchedulerStatus() {
  const s = g.__nightshiftScheduler;
  return { running: Boolean(s), startedAt: s?.startedAt ?? null, nextTick: s?.job.nextRun()?.toISOString() ?? null };
}

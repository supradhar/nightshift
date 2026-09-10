import { Cron } from "croner";
import { nightshift } from "./store";
import { creditState, eveningSummaryDue, localClock, runCycle, runEveningSummary } from "./runner";
import { CADENCE_GAP_MS, companyAutoRun, companyCadence, type Company } from "./types";

interface State {
  job: Cron;
  startedAt: string;
  version: number;
}

/** Bump so HMR / restarts replace an older cron (hourly tick used to live here). */
const SCHEDULER_VERSION = 6;
const STALE_MS = 3 * 60_000;

const g = globalThis as unknown as { __nightshiftScheduler?: State };

export function dueForCycle(c: Company, now = Date.now()): boolean {
  if (!companyAutoRun(c)) return false;
  const cadence = companyCadence(c);
  if (cadence === "nightly") {
    const { date, hour } = localClock(c.timezone);
    return hour === c.runHour && c.lastCycleDate !== date;
  }
  const last = c.lastCycleAt ? Date.parse(c.lastCycleAt) : 0;
  const gap = CADENCE_GAP_MS[cadence];
  return now - (Number.isFinite(last) ? last : 0) >= gap;
}

function dueForEveningSummary(c: Company): boolean {
  return eveningSummaryDue(c) && Boolean(c.lastCycleAt);
}

/** Minute tick: 24/7 and interval cadences, plus the one-shot nightly cycle and evening summary. */
async function tick() {
  await nightshift.failStaleTasks(STALE_MS).catch(() => undefined);
  const companies = await nightshift.allCompanies();
  for (const c of companies) {
    try {
      if (await nightshift.hasRunningTask(c.id)) continue;
      if (dueForCycle(c)) {
        const credits = await creditState(c.userId);
        if (!credits.unlimited && credits.remaining < 1) continue;
        await runCycle(c.id, "schedule");
      } else if (dueForEveningSummary(c)) {
        await runEveningSummary(c.id, "schedule");
      }
    } catch (err) {
      console.error(`[nightshift] scheduled work failed for ${c.name}:`, err);
    }
  }
}

export async function startNightshiftScheduler() {
  if (g.__nightshiftScheduler?.version === SCHEDULER_VERSION) return;
  g.__nightshiftScheduler?.job.stop();
  await nightshift.failStaleTasks(0, "Interrupted by a server restart.").catch(() => undefined);
  const job = new Cron("* * * * *", { protect: true }, () => tick().catch((err) => console.error("[nightshift] tick failed:", err)));
  g.__nightshiftScheduler = { job, startedAt: new Date().toISOString(), version: SCHEDULER_VERSION };
  tick().catch((err) => console.error("[nightshift] boot tick failed:", err));
}

export function nightshiftSchedulerStatus() {
  const s = g.__nightshiftScheduler;
  return { running: Boolean(s), startedAt: s?.startedAt ?? null, nextTick: s?.job.nextRun()?.toISOString() ?? null };
}

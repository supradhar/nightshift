import { explainCron, nextCronRuns } from "./cron";

/**
 * Curated FlowForge cron schedule catalog with human explanations and next-run previews.
 */

export interface CronCatalogItem {
  id: string;
  label: string;
  cron: string;
  category: "monitoring" | "reporting" | "maintenance" | "growth";
}

export const CRON_CATALOG: CronCatalogItem[] = [
  { id: "every_5m", label: "Every 5 minutes (uptime probes)", cron: "*/5 * * * *", category: "monitoring" },
  { id: "every_15m", label: "Every 15 minutes (queue sweep)", cron: "*/15 * * * *", category: "monitoring" },
  { id: "hourly", label: "Top of every hour", cron: "0 * * * *", category: "maintenance" },
  { id: "morning_brief", label: "Daily morning brief (08:30 UTC)", cron: "30 8 * * *", category: "reporting" },
  { id: "weekday_standup", label: "Weekdays at 09:00 UTC", cron: "0 9 * * 1-5", category: "growth" },
  { id: "monday_weekly", label: "Every Monday at 07:00 UTC", cron: "0 7 * * 1", category: "reporting" },
  { id: "month_start", label: "1st of every month at 00:05 UTC", cron: "5 0 1 * *", category: "maintenance" },
];

export function describeCronCatalog(fromDate = new Date()) {
  return CRON_CATALOG.map((item) => ({
    ...item,
    explanation: explainCron(item.cron),
    nextRunsUtc: nextCronRuns(item.cron, 3, fromDate).map((d) => d.toISOString()),
  }));
}

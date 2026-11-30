/**
 * Full 5-field POSIX cron parser, validator, human-readable explainer,
 * and next-N-runs calculator (UTC) with month/weekday alias support.
 */

export interface ParsedCron {
  raw: string;
  minutes: Set<number>;
  hours: Set<number>;
  daysOfMonth: Set<number>;
  months: Set<number>;
  daysOfWeek: Set<number>;
  domWildcard: boolean;
  dowWildcard: boolean;
}

const MONTH_ALIASES: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

const DOW_ALIASES: Record<string, number> = {
  sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6,
};

function parseTokenValue(raw: string, min: number, max: number, aliases?: Record<string, number>): number {
  const lower = raw.trim().toLowerCase();
  if (aliases && lower in aliases) return aliases[lower]!;
  if (!/^\d+$/.test(lower)) {
    throw new Error(`Invalid cron token "${raw}"`);
  }
  const num = Number(lower);
  // Allow Sunday as 7 in day-of-week field and normalize to 0.
  if (max === 6 && num === 7) return 0;
  if (num < min || num > max) {
    throw new Error(`Cron value ${num} out of bounds [${min}..${max}]`);
  }
  return num;
}

function parseCronField(
  field: string,
  min: number,
  max: number,
  aliases?: Record<string, number>,
): { values: Set<number>; isWildcard: boolean } {
  const trimmed = field.trim();
  if (!trimmed) throw new Error("Empty cron field");
  const isWildcard = trimmed === "*";
  const values = new Set<number>();

  for (const part of trimmed.split(",")) {
    const [rangePart, stepStr] = part.split("/");
    const step = stepStr !== undefined ? Number(stepStr) : 1;
    if (!Number.isInteger(step) || step <= 0) {
      throw new Error(`Invalid cron step "${stepStr}"`);
    }

    if (rangePart === "*") {
      for (let v = min; v <= max; v += step) values.add(v);
      continue;
    }

    if (rangePart.includes("-")) {
      const [startRaw, endRaw] = rangePart.split("-");
      const start = parseTokenValue(startRaw!, min, max, aliases);
      const end = parseTokenValue(endRaw!, min, max, aliases);
      if (start > end) throw new Error(`Invalid cron range "${rangePart}"`);
      for (let v = start; v <= end; v += step) values.add(v);
      continue;
    }

    const single = parseTokenValue(rangePart!, min, max, aliases);
    if (stepStr !== undefined) {
      for (let v = single; v <= max; v += step) values.add(v);
    } else {
      values.add(single);
    }
  }

  return { values, isWildcard };
}

export function parseCronExpression(expr: string): ParsedCron {
  const parts = expr.trim().split(/\s+/);
  if (parts.length !== 5) {
    throw new Error(`Cron expression must have 5 fields, got ${parts.length}`);
  }
  const [minF, hrF, domF, monF, dowF] = parts as [string, string, string, string, string];
  const minutes = parseCronField(minF, 0, 59);
  const hours = parseCronField(hrF, 0, 23);
  const dom = parseCronField(domF, 1, 31);
  const months = parseCronField(monF, 1, 12, MONTH_ALIASES);
  const dow = parseCronField(dowF, 0, 6, DOW_ALIASES);

  return {
    raw: expr.trim(),
    minutes: minutes.values,
    hours: hours.values,
    daysOfMonth: dom.values,
    months: months.values,
    daysOfWeek: dow.values,
    domWildcard: dom.isWildcard,
    dowWildcard: dow.isWildcard,
  };
}

export function cronMatchesUtc(parsed: ParsedCron, date: Date): boolean {
  const min = date.getUTCMinutes();
  const hr = date.getUTCHours();
  const dom = date.getUTCDate();
  const mon = date.getUTCMonth() + 1;
  const dow = date.getUTCDay();

  if (!parsed.minutes.has(min) || !parsed.hours.has(hr) || !parsed.months.has(mon)) {
    return false;
  }

  if (parsed.domWildcard && parsed.dowWildcard) return true;
  if (parsed.domWildcard) return parsed.daysOfWeek.has(dow);
  if (parsed.dowWildcard) return parsed.daysOfMonth.has(dom);
  // POSIX standard: when both DOM and DOW are restricted, match if either matches.
  return parsed.daysOfMonth.has(dom) || parsed.daysOfWeek.has(dow);
}

/** Compute the next `count` UTC timestamps matching a 5-field cron expression. */
export function nextCronRuns(expr: string, count = 5, fromDate = new Date()): Date[] {
  const parsed = parseCronExpression(expr);
  const runs: Date[] = [];
  const cursor = new Date(fromDate.getTime());
  cursor.setUTCSeconds(0, 0);
  cursor.setUTCMinutes(cursor.getUTCMinutes() + 1);

  // Scan up to 1 year (525,600 minutes) to avoid infinite loops on impossible dates like Feb 31.
  const maxMinutes = 525_600;
  for (let i = 0; i < maxMinutes && runs.length < count; i++) {
    if (cronMatchesUtc(parsed, cursor)) {
      runs.push(new Date(cursor.getTime()));
    }
    cursor.setUTCMinutes(cursor.getUTCMinutes() + 1);
  }
  return runs;
}

const DOW_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Produce a readable English summary for any valid 5-field cron expression. */
export function explainCron(expr: string): string {
  const parsed = parseCronExpression(expr);
  const mins = [...parsed.minutes].sort((a, b) => a - b);
  const hrs = [...parsed.hours].sort((a, b) => a - b);

  let timeDesc: string;
  if (mins.length === 60 && hrs.length === 24) {
    timeDesc = "Every minute";
  } else if (hrs.length === 24 && mins.length > 1) {
    timeDesc = `At minute(s) ${mins.join(", ")} of every hour`;
  } else if (hrs.length === 1 && mins.length === 1) {
    timeDesc = `At ${String(hrs[0]).padStart(2, "0")}:${String(mins[0]).padStart(2, "0")} UTC`;
  } else {
    timeDesc = `At hour(s) ${hrs.join(", ")} and minute(s) ${mins.join(", ")} UTC`;
  }

  const parts = [timeDesc];
  if (!parsed.domWildcard) {
    parts.push(`on day(s) ${[...parsed.daysOfMonth].sort((a, b) => a - b).join(", ")} of the month`);
  }
  if (!parsed.dowWildcard) {
    const names = [...parsed.daysOfWeek].sort((a, b) => a - b).map((d) => DOW_NAMES[d] ?? String(d));
    parts.push(`on ${names.join(", ")}`);
  }
  if (parsed.months.size < 12) {
    parts.push(`in month(s) ${[...parsed.months].sort((a, b) => a - b).join(", ")}`);
  }

  return parts.join(" ");
}

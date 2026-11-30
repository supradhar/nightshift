/**
 * RFC-5545 iCalendar (.ics) feed generator and time-slot conflict detector.
 */

export interface CalendarEventItem {
  uid: string;
  summary: string;
  description?: string;
  location?: string;
  startIso: string;
  endIso: string;
}

function formatIcsUtc(iso: string): string {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) {
    return new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  }
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

/** Fold long iCalendar lines at 75 octets per RFC-5545 §3.1. */
export function foldIcsLine(line: string): string {
  if (line.length <= 75) return line;
  const parts: string[] = [line.slice(0, 75)];
  let pos = 75;
  while (pos < line.length) {
    parts.push(` ${line.slice(pos, pos + 74)}`);
    pos += 74;
  }
  return parts.join("\r\n");
}

export function buildIcsFeed(calendarName: string, events: CalendarEventItem[]): string {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Nightshift//Schedule Feed//EN",
    "CALSCALE:GREGORIAN",
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  const stamp = formatIcsUtc(new Date().toISOString());
  for (const ev of events) {
    lines.push("BEGIN:VEVENT");
    lines.push(foldIcsLine(`UID:${escapeIcsText(ev.uid)}`));
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART:${formatIcsUtc(ev.startIso)}`);
    lines.push(`DTEND:${formatIcsUtc(ev.endIso)}`);
    lines.push(foldIcsLine(`SUMMARY:${escapeIcsText(ev.summary)}`));
    if (ev.description) lines.push(foldIcsLine(`DESCRIPTION:${escapeIcsText(ev.description)}`));
    if (ev.location) lines.push(foldIcsLine(`LOCATION:${escapeIcsText(ev.location)}`));
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

/** Find overlapping time-slot pairs among scheduled calendar events. */
export function detectScheduleConflicts(
  events: CalendarEventItem[],
): Array<{ eventA: string; eventB: string; overlapMinutes: number }> {
  const sorted = [...events]
    .map((e) => ({
      uid: e.uid,
      start: Date.parse(e.startIso),
      end: Date.parse(e.endIso),
    }))
    .filter((e) => Number.isFinite(e.start) && Number.isFinite(e.end) && e.end > e.start)
    .sort((a, b) => a.start - b.start);

  const conflicts: Array<{ eventA: string; eventB: string; overlapMinutes: number }> = [];
  for (let i = 0; i < sorted.length; i++) {
    const a = sorted[i]!;
    for (let j = i + 1; j < sorted.length; j++) {
      const b = sorted[j]!;
      if (b.start >= a.end) break;
      const overlapMs = Math.min(a.end, b.end) - b.start;
      if (overlapMs > 0) {
        conflicts.push({
          eventA: a.uid,
          eventB: b.uid,
          overlapMinutes: Math.round(overlapMs / 60_000),
        });
      }
    }
  }
  return conflicts;
}

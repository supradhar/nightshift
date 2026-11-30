import { NextResponse } from "next/server";
import { error } from "@/lib/api";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { buildIcsFeed, type CalendarEventItem } from "@/lib/platform/schedule-calendar";
import { recordTitle } from "@/lib/nightshift/product/spec";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) return error("Company not found", 404);

  const product = await ensureProvisioned(company);
  const events: CalendarEventItem[] = [];

  for (const entity of product.spec?.entities ?? []) {
    const dateField = entity.fields.find((f) => f.type === "date" || f.key.includes("date"));
    if (!dateField) continue;
    for (const row of product.tables[entity.key] ?? []) {
      const rawDate = row.fields[dateField.key];
      if (!rawDate) continue;
      const startMs = Date.parse(rawDate);
      if (!Number.isFinite(startMs)) continue;
      events.push({
        uid: `${row.id}@${slug}.nightshift`,
        summary: `${entity.singular}: ${recordTitle(entity, row)}`,
        description: Object.entries(row.fields)
          .map(([k, v]) => `${k}: ${v}`)
          .join("\n"),
        startIso: new Date(startMs).toISOString(),
        endIso: new Date(startMs + 3_600_000).toISOString(),
      });
    }
  }

  const ics = buildIcsFeed(`${company.name} Schedule`, events);
  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}-schedule.ics"`,
    },
  });
}

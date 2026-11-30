import { NextResponse } from "next/server";
import { error, json } from "@/lib/api";
import { resolveRuntimeAccess } from "@/lib/nightshift/runtime/access";
import { auditTrail } from "@/lib/nightshift/runtime/audit";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const access = await resolveRuntimeAccess(request, slug, "read");
  if (!access.company) return error("Company not found", 404);
  if (!access.authorized) return error(access.reason ?? "Unauthorized", 401);

  const url = new URL(request.url);
  const format = url.searchParams.get("format") ?? "json";
  if (format === "csv") {
    const csv = await auditTrail.exportCsv(slug);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${slug}-audit.csv"`,
      },
    });
  }

  const action = url.searchParams.get("action") ?? undefined;
  const actor = url.searchParams.get("actor") ?? undefined;
  const [entries, verification] = await Promise.all([
    auditTrail.list(slug, { action, actor, limit: 150 }),
    auditTrail.verify(slug),
  ]);

  return json({ entries, verification });
}

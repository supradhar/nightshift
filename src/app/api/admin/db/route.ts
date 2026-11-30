import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ADMIN_COOKIE, isAdminCookieValid } from "@/lib/admin-auth";
import { error, handleError, json } from "@/lib/api";
import { applyPendingMigrations } from "@/lib/db/driver";
import { MIGRATIONS, renderFullSchemaSql } from "@/lib/db/migrations";
import { getDatabaseDiagnostics, syncJsonToPostgres } from "@/lib/db/sync";
import { v } from "@/lib/platform/validation";

export const dynamic = "force-dynamic";

const ActionSchema = v.object({
  action: v.enumOf(["migrate", "sync"]),
});

async function requireAdmin() {
  const cookieStore = await cookies();
  const cookie = cookieStore.get(ADMIN_COOKIE)?.value;
  return isAdminCookieValid(cookie);
}

export async function GET(request: Request) {
  if (!(await requireAdmin())) {
    return error("Unauthorized", 401);
  }
  const url = new URL(request.url);
  if (url.searchParams.get("format") === "sql") {
    return new NextResponse(renderFullSchemaSql(), {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": 'attachment; filename="nightshift-schema.sql"',
      },
    });
  }

  const diagnostics = await getDatabaseDiagnostics();
  return json({
    diagnostics,
    migrations: MIGRATIONS.map((m) => ({
      id: m.id,
      version: m.version,
      name: m.name,
      description: m.description,
      checksum: m.checksum.slice(0, 12),
      statements: m.upSql.length,
    })),
  });
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) {
    return error("Unauthorized", 401);
  }
  try {
    const body = ActionSchema.parse(await request.json());
    if (body.action === "migrate") {
      const result = await applyPendingMigrations();
      return json({ ok: true, result });
    }
    const result = await syncJsonToPostgres();
    return json({ ok: true, result });
  } catch (err) {
    return handleError(err);
  }
}

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ADMIN_COOKIE, isAdminCookieValid } from "@/lib/admin-auth";
import { error } from "@/lib/api";
import { store } from "@/lib/engine/store";
import { buildWorkflowScheduleIcs } from "@/lib/engine/advanced/schedule-calendar-bridge";

export const dynamic = "force-dynamic";

export async function GET() {
  const jar = await cookies();
  if (!(await isAdminCookieValid(jar.get(ADMIN_COOKIE)?.value))) {
    return error("Unauthorized", 401);
  }

  const workflows = await store.listWorkflows();
  const ics = buildWorkflowScheduleIcs(workflows, 5);
  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="flowforge-schedules.ics"',
    },
  });
}

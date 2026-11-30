import { cookies } from "next/headers";
import { ADMIN_COOKIE, isAdminCookieValid } from "@/lib/admin-auth";
import { error, json } from "@/lib/api";
import { runEnvDoctor } from "@/lib/platform/env-doctor";

export const dynamic = "force-dynamic";

export async function GET() {
  const jar = await cookies();
  if (!(await isAdminCookieValid(jar.get(ADMIN_COOKIE)?.value))) {
    return error("Unauthorized", 401);
  }
  return json(runEnvDoctor());
}

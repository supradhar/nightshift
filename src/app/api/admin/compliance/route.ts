import { cookies } from "next/headers";
import { ADMIN_COOKIE, isAdminCookieValid } from "@/lib/admin-auth";
import { error, handleError, json } from "@/lib/api";
import { exportDataSubjectBundle } from "@/lib/platform/gdpr";
import { auditTrail } from "@/lib/nightshift/runtime/audit";
import { v } from "@/lib/platform/validation";

export const dynamic = "force-dynamic";

const DsarSchema = v.object({
  email: v.string().trim().email(),
});

export async function POST(request: Request) {
  const jar = await cookies();
  if (!(await isAdminCookieValid(jar.get(ADMIN_COOKIE)?.value))) {
    return error("Unauthorized", 401);
  }

  try {
    const body = DsarSchema.parse(await request.json());
    const bundle = await exportDataSubjectBundle(body.email);
    await auditTrail.append("admin", {
      actor: "admin",
      action: "compliance.dsar_export",
      target: bundle.subjectHash,
    });
    return json({ bundle });
  } catch (err) {
    return handleError(err);
  }
}

import { cookies } from "next/headers";
import { ADMIN_COOKIE, isAdminCookieValid } from "@/lib/admin-auth";
import { error, json } from "@/lib/api";
import { nightshift } from "@/lib/nightshift/store";
import { usageMeter } from "@/lib/platform/usage-metering";

export const dynamic = "force-dynamic";

export async function GET() {
  const jar = await cookies();
  if (!(await isAdminCookieValid(jar.get(ADMIN_COOKIE)?.value))) {
    return error("Unauthorized", 401);
  }

  const companies = await nightshift.allCompanies();
  const reports = await Promise.all(
    companies.slice(0, 50).map(async (c) => {
      const sub = await nightshift.getSubscription(c.userId);
      const report = await usageMeter.report(c.slug, sub.tier);
      return { companyName: c.name, slug: c.slug, report };
    }),
  );

  return json({ reports });
}

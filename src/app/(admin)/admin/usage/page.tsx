import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { nightshift } from "@/lib/nightshift/store";
import { usageMeter } from "@/lib/platform/usage-metering";
import { UsageConsole } from "@/components/admin/usage-console";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function AdminUsagePage() {
  const companies = await nightshift.allCompanies();
  const reports = await Promise.all(
    companies.slice(0, 50).map(async (c) => {
      const sub = await nightshift.getSubscription(c.userId);
      const report = await usageMeter.report(c.slug, sub.tier);
      return { companyName: c.name, slug: c.slug, report };
    }),
  );

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Tenant usage & quotas</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Monthly metered usage across API calls, agent runs, webhooks, emails, and storage.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href="/admin" />}>
          <ArrowLeftIcon data-icon="inline-start" /> Back to admin
        </Button>
      </div>

      <UsageConsole reports={reports} />
    </div>
  );
}

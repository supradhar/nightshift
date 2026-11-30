import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { computeOutreachFunnel } from "@/lib/nightshift/comms/campaign-analytics";
import { buildDnsChecklist, buildWarmupSchedule } from "@/lib/nightshift/comms/deliverability";
import { summarizeInboxQueue } from "@/lib/nightshift/comms/inbound-router";
import { CommsConsole } from "@/components/nightshift/comms-console";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function CompanyCommsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company } = await loadOwnedCompany(slug);
  const funnel = computeOutreachFunnel(company);
  const inbox = summarizeInboxQueue(company.inbox ?? []);
  const warmup = buildWarmupSchedule(100);
  const dns = buildDnsChecklist(`hello@${company.slug}.com`, "resend");

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{company.name} outreach & deliverability</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Sequence funnel metrics, DNS authentication checklist, and inbound support triage.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href={`/nightshift/dashboard/${company.slug}/workspace`} />}>
          <ArrowLeftIcon data-icon="inline-start" /> Workspace
        </Button>
      </div>

      <CommsConsole
        slug={slug}
        funnel={funnel}
        inboxItems={inbox.items}
        warmup={warmup}
        initialDns={dns}
      />
    </div>
  );
}

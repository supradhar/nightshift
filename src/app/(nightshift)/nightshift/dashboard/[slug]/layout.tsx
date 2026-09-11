import Link from "next/link";
import { ExternalLinkIcon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { STATUS_LABELS, cycleQueued } from "@/lib/nightshift/types";
import { RunCycleButton, LiveRefresh } from "@/components/nightshift/run-controls";
import { CompanyTabs } from "@/components/nightshift/company-tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default async function CompanyLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company } = await loadOwnedCompany(slug);
  await ensureProvisioned(company);
  const running = (await nightshift.hasRunningTask(company.id)) || cycleQueued(company);
  const base = `/nightshift/dashboard/${company.slug}`;
  const siteHref = company.externalUrl || `/c/${company.slug}`;

  return (
    <div className="grid gap-6">
      <LiveRefresh active={running} />
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">{company.name}</h1>
            <Badge variant={company.status === "live" ? "default" : "secondary"}>{running ? "Agents working..." : STATUS_LABELS[company.status]}</Badge>
          </div>
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{company.idea}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" render={<a href={`/c/${company.slug}/app`} target="_blank" rel="noreferrer noopener" />}>
            <ExternalLinkIcon data-icon="inline-start" />
            Open dashboard
          </Button>
          <Button variant="outline" render={<a href={siteHref} target="_blank" rel="noreferrer noopener" />}>
            <ExternalLinkIcon data-icon="inline-start" />
            View website
          </Button>
          <RunCycleButton companyId={company.id} disabled={running} />
        </div>
      </div>

      <CompanyTabs base={base} />

      {children}
      <p className="text-xs text-muted-foreground">
        <Link href="/nightshift/dashboard" className="underline-offset-4 hover:underline">
          All companies
        </Link>
      </p>
    </div>
  );
}

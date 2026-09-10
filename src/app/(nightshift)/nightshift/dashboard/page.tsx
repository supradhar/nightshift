import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRightIcon, GlobeIcon, MoonStarIcon, PlusIcon } from "lucide-react";
import { requireNightshiftUser } from "@/lib/nightshift/page-helpers";
import { nightshift } from "@/lib/nightshift/store";
import { creditState } from "@/lib/nightshift/runner";
import { cadenceScheduleLabel, STATUS_LABELS, WEBSITE_LABELS, cycleQueued } from "@/lib/nightshift/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function CompaniesPage() {
  const user = await requireNightshiftUser();
  const companies = await nightshift.listCompanies(user.id);
  if (!companies.length) redirect("/nightshift/dashboard/new?first=1");
  const credits = await creditState(user.id);
  const canAdd = credits.unlimited || companies.length < credits.tier.companies;
  const runningById = new Map(
    await Promise.all(companies.map(async (c) => [c.id, (await nightshift.hasRunningTask(c.id)) || cycleQueued(c)] as const)),
  );

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Your companies</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {credits.unlimited
              ? "Owner account: unlimited companies and credits."
              : `${companies.length} of ${credits.tier.companies} on the ${credits.tier.name} plan.`}
          </p>
        </div>
        <Button render={<Link href={canAdd ? "/nightshift/dashboard/new" : "/nightshift/dashboard/billing"} />}>
          <PlusIcon data-icon="inline-start" />
          {canAdd ? "New company" : "Upgrade to add more"}
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {companies.map((c) => {
          const running = runningById.get(c.id) ?? false;
          return (
            <Link
              key={c.id}
              href={`/nightshift/dashboard/${c.slug}`}
              className="group rounded-2xl border border-border bg-card p-5 transition-colors hover:border-foreground/30"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold">{c.name}</h2>
                  <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{c.idea}</p>
                </div>
                <Badge variant={c.status === "live" ? "default" : "secondary"}>{running ? "Working..." : STATUS_LABELS[c.status]}</Badge>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <GlobeIcon className="size-4" />
                  <span>{WEBSITE_LABELS[c.websiteStatus]}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                  <MoonStarIcon className="size-4" />
                  <span>{cadenceScheduleLabel(c)}</span>
                </div>
              </dl>
              <div className="mt-4 flex items-center gap-1 text-sm font-medium text-violet-700 group-hover:underline dark:text-violet-300">
                Open dashboard <ArrowRightIcon className="size-4" />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

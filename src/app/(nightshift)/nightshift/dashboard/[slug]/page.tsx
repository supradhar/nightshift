import Link from "next/link";
import { ArrowRightIcon, CoinsIcon, FileTextIcon, GlobeIcon, InboxIcon, MoonStarIcon, UsersIcon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { nightshift } from "@/lib/nightshift/store";
import { creditState, scrubCycleCopy } from "@/lib/nightshift/runner";
import { AGENTS } from "@/lib/nightshift/agents";
import { aiLabel, aiMode } from "@/lib/nightshift/ai";
import { connectionsFor, mailDeliveryMode } from "@/lib/nightshift/deliver";
import { DOCUMENT_LABELS, WEBSITE_LABELS, cadenceScheduleLabel, cycleQueued, type DocumentKind } from "@/lib/nightshift/types";
import { formatDate, relativeTime } from "@/lib/format";
import { Markdown } from "@/components/nightshift/markdown";
import { TaskFeed } from "@/components/nightshift/task-feed";
import { AgentIcon } from "@/components/nightshift/agent-icon";
import { EveningSummaryButton, LiveRefresh, RunAgentButton } from "@/components/nightshift/run-controls";
import { TierPicker } from "@/components/nightshift/tier-picker";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

const OVERVIEW_DOCS: DocumentKind[] = ["mission", "market_research", "competitor_research", "content_calendar", "outreach_sequence", "support_playbook", "ad_plan", "finance_report"];

export default async function CompanyOverview({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const { user, company } = await loadOwnedCompany(slug);
  const [docs, tasks, credits, mailCfg] = await Promise.all([
    nightshift.listDocuments(company.id),
    nightshift.listTasks(company.id, 8),
    creditState(user.id),
    connectionsFor(user.id),
  ]);
  const mail = mailDeliveryMode(mailCfg);
  const latest = new Map<DocumentKind, (typeof docs)[number]>();
  for (const d of docs) if (!latest.has(d.kind)) latest.set(d.kind, d);
  const running = tasks.some((t) => t.status === "running");
  const queued = cycleQueued(company);
  const runningAgents = new Set(tasks.filter((t) => t.status === "running").map((t) => t.agent));
  const morning = latest.get("morning_plan");
  const evening = latest.get("evening_summary");
  const base = `/nightshift/dashboard/${company.slug}`;
  const showTiers = sp.tier_plan !== undefined;
  const welcome = sp.welcome === "1";
  const leadsWaiting = company.leads.filter((l) => !l.contactedAt).length;
  const repliesWaiting = company.inbox.filter((m) => m.draftReply && !m.sentAt).length;

  return (
    <div className="grid gap-6">
      <LiveRefresh active={running || welcome || queued} />

      {welcome && (
        <Alert>
          <MoonStarIcon />
          <AlertTitle>Your team is on it</AlertTitle>
          <AlertDescription>
            The onboarding cycle is running: mission, research, competitors, content, outreach, support, finance, landing page, then
            your first morning plan. This page updates as each agent finishes.
          </AlertDescription>
        </Alert>
      )}

      {showTiers && <TierPicker user={user} current={credits.tier.key} compact />}

      {(leadsWaiting > 0 || repliesWaiting > 0) && (
        <Alert>
          <InboxIcon />
          <AlertTitle>Needs you</AlertTitle>
          <AlertDescription>
            {leadsWaiting > 0 ? `${leadsWaiting} lead${leadsWaiting === 1 ? "" : "s"} waiting for outreach. ` : ""}
            {repliesWaiting > 0
              ? `${repliesWaiting} support repl${repliesWaiting === 1 ? "y" : "ies"} drafted — edit and send from Workspace.`
              : ""}{" "}
            <Link href={`${base}/workspace`} className="font-medium underline-offset-4 hover:underline">
              Open Workspace
            </Link>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          icon={CoinsIcon}
          label="Credits"
          value={credits.unlimited ? "Unlimited" : `${credits.remaining} / ${credits.included}`}
          hint={credits.unlimited ? "Owner account" : `${credits.tier.name} plan, resets monthly`}
          href="/nightshift/dashboard/billing"
        />
        <Stat
          icon={GlobeIcon}
          label="Website"
          value={WEBSITE_LABELS[company.websiteStatus]}
          hint={company.websiteUpdatedAt ? `Updated ${relativeTime(company.websiteUpdatedAt)}` : company.externalUrl ? "Your existing site" : "Engineer builds it on the first cycle"}
          href={company.websiteHtml ? `/nightshift/site/${company.slug}` : company.externalUrl}
          external
        />
        <Stat
          icon={UsersIcon}
          label="Leads"
          value={String(company.leads.length)}
          hint={leadsWaiting ? `${leadsWaiting} waiting for outreach` : company.leads.length ? "All contacted" : "Add leads in Workspace"}
          href={`${base}/workspace`}
        />
        <Stat
          icon={InboxIcon}
          label="Inbox"
          value={String(company.inbox.length)}
          hint={repliesWaiting ? `${repliesWaiting} repl${repliesWaiting === 1 ? "y" : "ies"} drafted for you` : "Paste customer messages"}
          href={`${base}/workspace#inbox`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-border bg-card p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Morning plan</h2>
            <span className="text-xs text-muted-foreground">{morning ? formatDate(morning.createdAt) : "Arrives after the first cycle"}</span>
          </div>
          <div className="mt-4">
            {morning ? (
              <Markdown content={scrubCycleCopy(morning.content).replace(/^#\s.*\n?/, "")} />
            ) : (
              <p className="text-sm text-muted-foreground">
                {running ? "The agents are working. The CEO writes the plan when they finish." : "The first cycle starts as soon as you create the company. You can also run one now."}
              </p>
            )}
          </div>
        </section>

        <div className="grid gap-6">
          <section className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-semibold">Status</h2>
            <dl className="mt-3 grid gap-2 text-sm">
              <Row k="Stage" v={company.status.charAt(0).toUpperCase() + company.status.slice(1)} />
              <Row k="Schedule" v={cadenceScheduleLabel(company)} />
              <Row k="Last cycle" v={relativeTime(company.lastCycleAt)} />
              <Row k="Model" v={aiLabel()} />
              <Row k="Email" v={mail === "resend" ? "Resend" : mail === "smtp" ? "SMTP" : "Outbox only"} />
            </dl>
            {aiMode() === "draft" && (
              <p className="mt-3 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
                Draft mode. Add an AI key to the server environment for model-written work. See Settings.
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Evening summary</h2>
              <EveningSummaryButton companyId={company.id} disabled={runningAgents.has("ceo")} />
            </div>
            {evening ? (
              <div className="mt-3">
                <p className="text-xs text-muted-foreground">{formatDate(evening.createdAt)}</p>
                <div className="mt-2 line-clamp-8">
                  <Markdown content={scrubCycleCopy(evening.content).replace(/^#\s.*\n?/, "")} />
                </div>
                <Link href={`${base}/documents/${evening.id}`} className="mt-2 inline-flex items-center gap-1 text-sm text-violet-700 underline-offset-4 hover:underline dark:text-violet-300">
                  Read full summary <ArrowRightIcon className="size-3.5" />
                </Link>
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">Written from 18:00 in your timezone (backfills if that hour was missed), or on demand.</p>
            )}
          </section>
        </div>
      </div>

      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Documents</h2>
          <Button variant="ghost" size="sm" render={<Link href={`${base}/documents`} />}>
            All documents <ArrowRightIcon data-icon="inline-end" />
          </Button>
        </div>
        <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {OVERVIEW_DOCS.map((kind) => {
            const doc = latest.get(kind);
            const agent = AGENTS.find((a) => a.document === kind)!;
            return (
              <li key={kind}>
                {doc ? (
                  <Link href={`${base}/documents/${doc.id}`} className="flex h-full items-start gap-3 rounded-xl border border-border p-3 transition-colors hover:border-foreground/30">
                    <FileTextIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{DOCUMENT_LABELS[kind]}</p>
                      <p className="text-xs text-muted-foreground">{relativeTime(doc.createdAt)}</p>
                    </div>
                  </Link>
                ) : (
                  <div className="flex h-full items-start gap-3 rounded-xl border border-dashed border-border p-3 text-muted-foreground">
                    <FileTextIcon className="mt-0.5 size-4 shrink-0" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{DOCUMENT_LABELS[kind]}</p>
                      <p className="text-xs">{runningAgents.has(agent.key) ? "Being written..." : company.agents[agent.key]?.enabled ? "After the next run" : "Agent paused"}</p>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Team</h2>
            <Button variant="ghost" size="sm" render={<Link href={`${base}/agents`} />}>
              Manage <ArrowRightIcon data-icon="inline-end" />
            </Button>
          </div>
          <ul className="mt-3 divide-y divide-border">
            {AGENTS.map((a) => {
              const setting = company.agents[a.key];
              const locked = a.premium && !credits.tier.ads && !credits.unlimited;
              return (
                <li key={a.key} className="flex items-center gap-3 py-2.5">
                  <AgentIcon agent={a.key} className="size-8" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{a.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {locked ? "Pro plan and up" : !setting?.enabled ? "Paused" : setting.lastRunAt ? `Last ran ${relativeTime(setting.lastRunAt)}` : a.schedule}
                    </p>
                  </div>
                  <RunAgentButton companyId={company.id} agent={a.key} disabled={runningAgents.has(a.key) || Boolean(locked)} label="Run" />
                </li>
              );
            })}
          </ul>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Recent activity</h2>
            <Button variant="ghost" size="sm" render={<Link href={`${base}/activity`} />}>
              Everything <ArrowRightIcon data-icon="inline-end" />
            </Button>
          </div>
          <TaskFeed tasks={tasks} emptyText="No activity yet. The first cycle starts as soon as you create the company." />
        </section>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value, hint, href, external }: { icon: typeof CoinsIcon; label: string; value: string; hint: string; href?: string; external?: boolean }) {
  const body = (
    <>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className="size-3.5" />
        {label}
      </div>
      <p className="mt-2 text-xl font-semibold tracking-tight">{value}</p>
      <p className="mt-0.5 truncate text-xs text-muted-foreground">{hint}</p>
    </>
  );
  const cls = "block rounded-2xl border border-border bg-card p-4 transition-colors hover:border-foreground/30";
  if (!href) return <div className={cls}>{body}</div>;
  if (external) {
    return (
      <a href={href} target="_blank" rel="noreferrer noopener" className={cls}>
        {body}
      </a>
    );
  }
  return (
    <Link href={href} className={cls}>
      {body}
    </Link>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="truncate text-right font-medium">{v}</dd>
    </div>
  );
}

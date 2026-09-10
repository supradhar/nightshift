import Link from "next/link";
import {
  ArrowRightIcon,
  BadgeDollarSignIcon,
  CheckCircle2Icon,
  MailIcon,
  MailWarningIcon,
  TimerIcon,
  ZapIcon,
} from "lucide-react";
import { store } from "@/lib/engine/store";
import { engineStatus } from "@/lib/engine/scheduler";
import { templates } from "@/lib/engine/templates";
import { reviews } from "@/lib/reviews/store";
import { paymentsConfigured } from "@/lib/reviews/billing";
import { PRO_PRICE } from "@/lib/reviews/types";
import { nightshift } from "@/lib/nightshift/store";
import { nightshiftSchedulerStatus } from "@/lib/nightshift/scheduler";
import { aiLabel, aiMode } from "@/lib/nightshift/ai";
import { describeTrigger, relativeTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { RunList } from "@/components/run-list";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [stats, workflows, runs, product] = await Promise.all([
    store.stats(),
    store.listWorkflows(),
    store.listRuns({ limit: 8 }),
    reviews.overview(),
  ]);
  const nightshiftStats = await nightshift.overview();
  const ns = nightshiftSchedulerStatus();
  const mrr = product.pro * Number(PRO_PRICE.replace(/[^0-9.]/g, ""));
  const status = engineStatus();
  const nextJob = status.scheduledJobs
    .filter((j) => j.nextRun)
    .sort((a, b) => (a.nextRun! < b.nextRun! ? -1 : 1))[0];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Owner dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            TapReview business numbers plus your private automation engine.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" render={<Link href="/monetize" />}>
            <BadgeDollarSignIcon data-icon="inline-start" />
            Revenue playbook
          </Button>
          <Button render={<Link href="/workflows/new" />}>
            <ZapIcon data-icon="inline-start" />
            New workflow
          </Button>
        </div>
      </div>

      <Card className="border-amber-400/40 bg-amber-400/5">
        <CardHeader>
          <CardTitle>TapReview — your product</CardTitle>
          <CardDescription>
            {paymentsConfigured()
              ? "Stripe checkout is connected. Every Pro upgrade lands here automatically."
              : "Stripe checkout is not connected yet: add STRIPE_PAYMENT_LINK and STRIPE_WEBHOOK_SECRET to take payments (README → Taking payments)."}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Metric label="Sign-ups" value={product.users} />
          <Metric label="Pro customers" value={product.pro} />
          <Metric label="MRR" value={`$${mrr}`} />
          <Metric label="Locations" value={product.locations} />
          <Metric label="Ratings → Google" value={`${product.ratings} → ${product.googleClicks}`} />
        </CardContent>
      </Card>

      <Card className="border-violet-500/40 bg-violet-500/5">
        <CardHeader>
          <CardTitle>Nightshift — AI that runs companies overnight</CardTitle>
          <CardDescription>
            {aiMode() === "draft"
              ? "Agents run in draft mode. Add AI_API_KEY (Groq, OpenRouter, Gemini, OpenAI) or ANTHROPIC_API_KEY for model-written work."
              : `Model: ${aiLabel()}. Scheduler ${ns.running ? "running" : "stopped"}; next hourly tick ${ns.nextTick ? relativeTime(ns.nextTick) : "—"}.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Metric label="Companies" value={nightshiftStats.companies} />
          <Metric label="Paying plans" value={nightshiftStats.paying} />
          <Metric label="MRR" value={`$${nightshiftStats.mrr}`} />
          <Metric label="Agent tasks" value={nightshiftStats.tasks} />
          <div className="flex items-end">
            <Button variant="outline" size="sm" render={<Link href="/nightshift" />}>
              Open Nightshift
            </Button>
          </div>
        </CardContent>
      </Card>

      {status.emailMode === "mock" ? (
        <Alert>
          <MailWarningIcon />
          <AlertTitle>Email is in mock mode</AlertTitle>
          <AlertDescription>
            Email steps are logged instead of sent, so you can build and test everything for free. Add
            SMTP credentials (see README — Gmail, Brevo and Resend all have free tiers) to send for real.
          </AlertDescription>
        </Alert>
      ) : (
        <Alert>
          <MailIcon />
          <AlertTitle>SMTP connected</AlertTitle>
          <AlertDescription>Email steps deliver through {process.env.SMTP_HOST}.</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Workflows" value={stats.workflows} hint={`${stats.enabled} active`} />
        <Stat label="Runs (24h)" value={stats.last24h} hint={`${stats.runs} total`} />
        <Stat
          label="Success rate"
          value={stats.successRate === null ? "—" : `${stats.successRate}%`}
          hint={stats.failed ? `${stats.failed} failed` : "no failures"}
        />
        <Stat
          label="Next scheduled run"
          value={nextJob ? relativeTime(nextJob.nextRun!) : "—"}
          hint={`${status.scheduledJobs.length} schedule${status.scheduledJobs.length === 1 ? "" : "s"} armed`}
        />
      </div>

      {workflows.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Start with a workflow you can sell this week</CardTitle>
            <CardDescription>
              Each template is a complete, working automation with a price and a target customer attached.
              Pick one, put a real client&apos;s details in the variables, and you have something to demo.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((t) => (
              <Link
                key={t.id}
                href={`/workflows/new?template=${t.id}`}
                className="group rounded-xl border border-border p-4 transition-colors hover:bg-muted/60"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="outline">{t.category}</Badge>
                  <ArrowRightIcon className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                </div>
                <h3 className="mt-3 font-medium">{t.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{t.tagline}</p>
                <p className="mt-3 text-xs font-medium text-emerald-700 dark:text-emerald-400">{t.priceHint}</p>
              </Link>
            ))}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <Card>
            <CardHeader>
              <CardTitle>Workflows</CardTitle>
              <CardDescription>{stats.enabled} of {stats.workflows} active</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2">
              {workflows.slice(0, 6).map((wf) => (
                <Link
                  key={wf.id}
                  href={`/workflows/${wf.id}`}
                  className="flex items-center gap-3 rounded-lg border border-border px-3 py-2.5 text-sm transition-colors hover:bg-muted/60"
                >
                  <span
                    className={`size-2 shrink-0 rounded-full ${wf.enabled ? "bg-emerald-500" : "bg-muted-foreground/40"}`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{wf.name}</div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <TimerIcon className="size-3" />
                      {describeTrigger(wf.trigger)} · last run {relativeTime(wf.lastRunAt)}
                    </div>
                  </div>
                  <Badge variant="secondary">{wf.runCount} runs</Badge>
                </Link>
              ))}
              {workflows.length > 6 && (
                <Button variant="ghost" size="sm" render={<Link href="/workflows" />}>
                  View all {workflows.length}
                </Button>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent runs</CardTitle>
              <CardDescription>Click a run to see its log.</CardDescription>
            </CardHeader>
            <CardContent>
              <RunList runs={runs} emptyMessage="No runs yet. Open a workflow and press Run now." />
            </CardContent>
          </Card>
        </div>
      )}

      <Card className="border-emerald-500/30 bg-emerald-500/5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2Icon className="size-4 text-emerald-600" />
            Today&apos;s money checklist
          </CardTitle>
          <CardDescription>The engine is the easy part. Revenue comes from the next four steps.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
          <Check>Create one workflow from a template with a real local business as the example client.</Check>
          <Check>Run it and screenshot the run log — that is your demo.</Check>
          <Check>Send the outreach script from the Monetize page to 20 businesses.</Check>
          <Check>Offer a 14-day free trial, then $99/month. Collect payment with a Stripe or PayPal link.</Check>
        </CardContent>
      </Card>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint: string }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</div>
        <div className="mt-2 text-2xl font-semibold tabular-nums">{value}</div>
        <div className="mt-1 text-xs text-muted-foreground">{hint}</div>
      </CardContent>
    </Card>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function Check({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-1 size-1.5 shrink-0 rounded-full bg-emerald-600" />
      <span>{children}</span>
    </div>
  );
}

import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRightIcon, CheckIcon, MoonStarIcon, SunriseIcon } from "lucide-react";
import { getCurrentUser } from "@/lib/reviews/auth";
import { AGENTS } from "@/lib/nightshift/agents";
import { TIERS } from "@/lib/nightshift/tiers";
import { NightshiftBrand } from "@/components/nightshift/brand";
import { AgentIcon } from "@/components/nightshift/agent-icon";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Nightshift: AI that runs your company while you sleep" },
  description: "Describe a company. Nine AI agents start immediately, keep running 24/7, and hand you a plan each morning.",
};

export default async function NightshiftLanding() {
  const user = await getCurrentUser();
  const start = user ? "/nightshift/dashboard/new" : "/signup?next=%2Fnightshift%2Fdashboard%2Fnew";

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 md:px-6">
        <NightshiftBrand />
        <nav className="flex items-center gap-2">
          <Button variant="ghost" size="sm" render={<a href="#agents" />} className="hidden sm:inline-flex">
            Agents
          </Button>
          <Button variant="ghost" size="sm" render={<a href="#pricing" />} className="hidden sm:inline-flex">
            Pricing
          </Button>
          {user ? (
            <Button size="sm" render={<Link href="/nightshift/dashboard" />}>Dashboard</Button>
          ) : (
            <>
              <Button variant="ghost" size="sm" render={<Link href="/login?next=%2Fnightshift%2Fdashboard" />}>Log in</Button>
              <Button size="sm" render={<Link href={start} />}>Start free</Button>
            </>
          )}
        </nav>
      </header>

      <section className="mx-auto grid w-full max-w-6xl gap-12 px-4 pt-12 pb-16 md:grid-cols-2 md:items-center md:px-6 md:pt-20">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs font-medium text-muted-foreground">
            <MoonStarIcon className="size-3 text-violet-600" />
            Nine agents. Auto 24/7. Starts the moment you save.
          </span>
          <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-5xl">AI that runs your company while you sleep.</h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            Describe the company. Nightshift provisions the stack immediately — a live site, company database, waitlist,
            checkout and admin — then nine agents start: a CEO sets priorities and specialists research, write outreach,
            answer support, keep the books and ship the product. Auto-run keeps going around the clock. You still get a
            morning plan with the three things only you can do.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" render={<Link href={start} />}>
              Start your first company
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
            <Button size="lg" variant="outline" render={<a href="#how" />}>
              See how a cycle works
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Free trial with 10 credits. No card required.</p>
        </div>
        <DashboardMock />
      </section>

      <section id="how" className="border-y border-border bg-muted/30">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 py-14 md:grid-cols-3 md:px-6">
          <Step
            n="1"
            title="Describe the company"
            body="Name, one-line idea, who it is for. The stack is provisioned at once (site, database, waitlist, checkout). The Engineer turns that idea into a complete product and keeps shipping one task every cycle."
          />
          <Step
            n="2"
            title="The agents keep working"
            body="Auto 24/7 is on by default: the team starts as soon as you save, then runs again about every 15 minutes. Switch to hourly, every four hours, or a single night slot if you want."
          />
          <Step
            n="3"
            title="You read the morning plan"
            body="What happened this cycle, the top three things only you can do today, and one question that would unblock the most progress. Delivered to your inbox."
          />
        </div>
      </section>

      <section id="agents" className="mx-auto w-full max-w-6xl px-4 py-16 md:px-6">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Your team</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Each agent owns one stream and leaves a document behind every time it runs. Pause any of them; run any of them on demand.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {AGENTS.map((a) => (
            <div key={a.key} className="flex gap-4 rounded-2xl border border-border p-5">
              <AgentIcon agent={a.key} />
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold">{a.name}</h3>
                  <span className="text-xs text-muted-foreground">{a.role}</span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{a.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-muted/30">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 md:grid-cols-2 md:items-center md:px-6">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">It does the work, not just the talking</h2>
            <ul className="mt-6 grid gap-3 text-sm">
              {[
                "Company stack provisioned on create: hosted site, database, waitlist, checkout, admin, downloadable repo",
                "Engineer turns the idea into a spec, schema, brand, website and working app, then keeps shipping from a backlog that never empties",
                "Waitlist signups get a welcome email immediately; pasted leads get a 3-step sequence. Resend is the free Postmark equivalent",
                "Social posts pushed to any scheduler through a webhook",
                "Support replies drafted for every message you paste in",
                "P&L, burn and runway from the ledger you keep in one place",
                "Bring your own model: OpenAI, Anthropic, Groq, OpenRouter, Gemini or a local Ollama",
              ].map((i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckIcon className="mt-0.5 size-4 text-emerald-600" />
                  {i}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-border bg-background p-6">
            <div className="flex items-center gap-2 text-sm font-medium">
              <SunriseIcon className="size-4 text-amber-500" /> Morning plan, Thursday
            </div>
            <div className="mt-4 grid gap-3 text-sm">
              <p className="text-muted-foreground">
                Overnight: research refreshed, 3 posts drafted, 5 leads emailed, landing page updated with the new price, finance
                report shows $0 revenue and $14 monthly costs.
              </p>
              <ol className="grid list-decimal gap-1.5 pl-5">
                <li>Reply to the two prospects who answered the outreach (20 min).</li>
                <li>Approve the drafted support reply for the pricing question (5 min).</li>
                <li>Add ten more leads from the Etsy seller forum (20 min).</li>
              </ol>
              <p className="text-muted-foreground">
                Question: which of the two prospects would pay this week, and what would they need to see?
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="pricing" className="mx-auto w-full max-w-6xl px-4 py-16 md:px-6">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Pricing</h2>
        <p className="mt-2 text-muted-foreground">
          One credit runs a full cycle or one agent on demand. Credits reset every month.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TIERS.map((t) => (
            <div key={t.key} className={`flex flex-col rounded-2xl border p-6 ${t.key === "standard" ? "border-primary shadow-sm" : "border-border"}`}>
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">{t.name}</h3>
                {t.key === "standard" && (
                  <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground">Most popular</span>
                )}
              </div>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="text-3xl font-bold">${t.price}</span>
                <span className="text-sm text-muted-foreground">{t.price ? "per month" : "to try"}</span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{t.blurb}</p>
              <ul className="mt-4 grid gap-2 text-sm">
                <li className="flex items-center gap-2"><CheckIcon className="size-4 text-emerald-600" />{t.companies === 1 ? "1 company" : `Up to ${t.companies} companies`}</li>
                <li className="flex items-center gap-2"><CheckIcon className="size-4 text-emerald-600" />{t.credits} credits per month</li>
                <li className="flex items-center gap-2"><CheckIcon className="size-4 text-emerald-600" />{t.ads ? "All nine agents, including Ad Manager" : "Eight agents (no Ad Manager)"}</li>
              </ul>
              <Button className="mt-6" variant={t.key === "standard" ? "default" : "outline"} render={<Link href={user ? "/nightshift/dashboard/billing" : start} />}>
                {t.price ? `Choose ${t.name}` : "Start free"}
              </Button>
            </div>
          ))}
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row md:px-6">
          <NightshiftBrand />
          <p>Self-hosted. Your data, your model key, your companies.</p>
        </div>
      </footer>
    </div>
  );
}

function Step({ n, title, body }: { n: string; title: string; body: string }) {
  return (
    <div>
      <span className="text-xs font-semibold text-violet-600">STEP {n}</span>
      <h3 className="mt-2 font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}

function DashboardMock() {
  const rows = [
    ["CEO", "Morning plan written", "done"],
    ["Engineer", "Landing page published", "done"],
    ["Email Outreach", "Sent email 1 to 5 leads", "done"],
    ["Social Media", "5 posts drafted", "done"],
    ["Finance", "Runway report updated", "running"],
  ];
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-xl shadow-black/5">
      <div className="flex items-center justify-between rounded-xl bg-muted/50 px-4 py-3">
        <div>
          <p className="text-sm font-semibold">Ledgerly</p>
          <p className="text-xs text-muted-foreground">Bookkeeping for Etsy sellers · 24/7 auto</p>
        </div>
        <span className="rounded-full bg-emerald-600/10 px-2.5 py-1 text-xs font-medium text-emerald-700">Shipping</span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        {[
          ["Credits", "17 / 20"],
          ["Website", "Live"],
          ["Leads", "12"],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-border p-3">
            <p className="text-xs text-muted-foreground">{k}</p>
            <p className="mt-1 text-sm font-semibold">{v}</p>
          </div>
        ))}
      </div>
      <ul className="mt-3 divide-y divide-border text-sm">
        {rows.map(([agent, what, status]) => (
          <li key={agent} className="flex items-center justify-between py-2">
            <span className="font-medium">{agent}</span>
            <span className="text-muted-foreground">{what}</span>
            <span className={`text-xs ${status === "done" ? "text-emerald-600" : "text-violet-600"}`}>{status === "done" ? "Done" : "Running"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

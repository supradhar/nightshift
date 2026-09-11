import type { AgentKey, Company, CompanyDocument, DocumentKind, LedgerEntry } from "./types";
import { DOCUMENT_LABELS } from "./types";
import { ROADMAP_INSTRUCTION, draftBuildNext } from "./product/roadmap";
import { inferMonthlyPriceCents } from "./product/pricing";

export interface AgentContext {
  company: Company;
  /** Latest document of each kind, newest first. */
  docs: CompanyDocument[];
  /** Human-readable date for the run, e.g. "Thursday, 10 September 2026". */
  dateLabel: string;
  /** Recent activity, newest first: "Agent — summary". */
  recent: string[];
}

export interface AgentDefinition {
  key: AgentKey;
  name: string;
  role: string;
  description: string;
  schedule: string;
  credits: number;
  document: DocumentKind;
  /** Requires a tier with `ads: true`. */
  premium?: boolean;
  system: string;
  prompt: (ctx: AgentContext) => string;
  draft: (ctx: AgentContext) => string;
}

const BASE_SYSTEM =
  "You are a senior operator working inside an autonomous company-building system. Write in clear, concrete, plain English. " +
  "Use Markdown with a single top-level '# Title' line, then short sections with '##' headings, bullet lists and numbered steps. " +
  "Never invent real customer names, statistics, or quotes; label assumptions as assumptions. Be specific to the company brief.";

function brief(ctx: AgentContext, kind: "full" | "compact" = "full"): string {
  const c = ctx.company;
  const ideaMax = kind === "compact" ? 2500 : 8000;
  const descMax = kind === "compact" ? 1200 : 4000;
  const docChars = kind === "compact" ? 700 : 1000;
  const docs = ctx.docs
    .filter((d) => d.kind !== "website_spec")
    .slice(0, kind === "compact" ? 3 : 4)
    .map((d) => `### ${DOCUMENT_LABELS[d.kind]} (${d.createdAt.slice(0, 10)})\n${d.content.slice(0, docChars)}`)
    .join("\n\n");
  const uploads = (c.briefFiles ?? [])
    .slice(0, kind === "compact" ? 2 : 6)
    .map((f) => `### Uploaded file: ${f.name}\n${f.text.slice(0, kind === "compact" ? 2000 : 6000)}`)
    .join("\n\n");
  return [
    `Company: ${c.name}`,
    `Idea:\n${c.idea.slice(0, ideaMax)}`,
    c.description && `Description:\n${c.description.slice(0, descMax)}`,
    c.targetCustomer && `Target customer: ${c.targetCustomer}`,
    `Stage: ${c.status}; website: ${c.websiteStatus}${c.externalUrl ? ` (${c.externalUrl})` : ""}`,
    `Public product: /c/${c.slug} (marketing) and /c/${c.slug}/app (working product).`,
    `Today: ${ctx.dateLabel}`,
    ctx.recent.length ? `Recent activity:\n- ${ctx.recent.slice(0, 6).join("\n- ")}` : "",
    uploads ? `Founder-uploaded documents (treat as source of truth; do not contradict them):\n\n${uploads}` : "",
    docs ? `Existing agent documents:\n\n${docs}` : "No agent documents exist yet.",
  ]
    .filter(Boolean)
    .join("\n\n");
}

function ledgerSummary(ledger: LedgerEntry[]) {
  const revenue = ledger.filter((e) => e.kind === "revenue").reduce((s, e) => s + e.amount, 0);
  const expenses = ledger.filter((e) => e.kind === "expense").reduce((s, e) => s + e.amount, 0);
  return { revenue, expenses, net: revenue - expenses };
}

function money(n: number) {
  return `$${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

export const AGENTS: AgentDefinition[] = [
  {
    key: "ceo",
    name: "CEO",
    role: "Orchestrator",
    description: "Sets the strategy, decides what every other agent works on, and writes your morning plan.",
    schedule: "Each cycle, first",
    credits: 1,
    document: "mission",
    system: BASE_SYSTEM + " You are the founding CEO: decisive, honest about risk, focused on getting to the first paying customers.",
    prompt: (ctx) =>
      `${brief(ctx)}\n\nWrite (or, if one exists, revise) the mission & strategy document. Include: one-paragraph mission, the customer and the pain, the offer and price, the wedge (why now, why this works), the 30-day goal, the 3 most important metrics, the top risks and how to reduce them, and the team plan (which agents own which stream). The Engineer turns the idea into a complete product (schema, brand, website, working app) and ships one backlog task every cycle — never stop. Keep it under 700 words.`,
    draft: (ctx) => {
      const c = ctx.company;
      return `# ${c.name}: mission & strategy

## Mission
${c.name} exists to help ${c.targetCustomer || "our customers"} with this: ${c.idea}. ${c.description || ""}

## Customer and pain
- Who: ${c.targetCustomer || "the customer segment named in the brief"}.
- Pain: they are currently solving this with spreadsheets, manual work or nothing at all (assumption: validate in the first ten conversations).
- Trigger: a specific moment when the pain becomes urgent enough to pay for.

## Offer and price
- Core offer: ${c.idea}.
- Launch price: a simple monthly subscription with a free trial. Start higher than feels comfortable; lower it only with evidence.
- Promise: a measurable outcome within the first two weeks.

## Why this can work now
- Distribution is cheap: communities, search and direct outreach reach ${c.targetCustomer || "the target customer"} without an ad budget.
- Delivery can be automated: the product runs mostly without human hours.

## 30-day goal
Ten conversations with real prospects, a live landing page with a waitlist, and the first three paying customers.

## Metrics that matter
1. Prospect conversations per week.
2. Landing page visitors to sign-ups.
3. Paying customers and monthly recurring revenue.

## Top risks
- Nobody pays: mitigate by charging from day one, even for a concierge version.
- Wrong channel: run outreach and social in parallel for two weeks, then double down on the one that answers.
- Building too much: ship the smallest thing that delivers the promise.

## Team plan
- Research and Competitors: research what to build next and queue development tasks.
- Social and Outreach: fill the top of the funnel every night.
- Support: turn every question into a FAQ entry.
- Finance: report cash and runway every night.
- Engineer: ship one backlog task every cycle (chatbot, agents, or whatever Research queued).`;
    },
  },
  {
    key: "research",
    name: "Market Research",
    role: "Analyst",
    description: "Fetches live web sources, writes the market report, and queues development tasks (custom screens or catalog modules) for the Engineer.",
    schedule: "Each cycle",
    credits: 1,
    document: "market_research",
    system: BASE_SYSTEM + " You are a pragmatic market researcher who cares about where paying customers actually are.",
    prompt: (ctx) =>
      `${brief(ctx)}\n\nYou have (or will be given) LIVE web sources. Write a market research report grounded in those sources: customer segments (ranked), the specific pain in each, how they solve it today, willingness to pay (assumptions labeled), where they gather (cite URLs you were given), buying triggers, and three positioning angles. Under 700 words. If a source is missing, say so — do not invent URLs.\n\nThen decide what to BUILD next so THIS product wins. Prefer a custom screen or table the sources imply, not a generic SaaS list.\n${ROADMAP_INSTRUCTION}`,
    draft: (ctx) => {
      const c = ctx.company;
      return `# Market research: ${c.name}

## Segments (ranked by urgency of the pain)
1. **Primary:** ${c.targetCustomer || "the customer named in the brief"}. Most acute pain, fastest to reach.
2. **Secondary:** adjacent teams or businesses who feel the same pain less often.
3. **Later:** larger organisations that will want integrations and procurement.

## How they solve it today
- Manual work, spreadsheets and copy-pasting between tools.
- Hiring a freelancer or agency at a much higher monthly cost.
- Ignoring the problem until it costs them a customer.

## Willingness to pay (assumptions to validate)
- If the product saves several hours a month or wins a single extra customer, a price between $19 and $99 per month is defensible.
- Ask prospects what they pay today for the workaround; anchor there.

## Where the customers gather
- Reddit and Facebook groups for the trade or niche.
- Industry newsletters and podcasts.
- Local business associations and trade shows.
- LinkedIn for B2B segments.

## Buying triggers
- A lost sale or bad review caused by the problem.
- A new hire or new location that makes the manual process break.
- Tax season, peak season or a product launch.

## Positioning angles to test
1. Outcome: "${c.idea}, done for you every night."
2. Time: "Get the afternoon back."
3. Risk: "Never miss another one."

${draftBuildNext(c)}`;
    },
  },
  {
    key: "competitors",
    name: "Competitor Research",
    role: "Analyst",
    description: "Tracks alternatives, their pricing and weaknesses, and sharpens your differentiation.",
    schedule: "Each cycle",
    credits: 1,
    document: "competitor_research",
    system: BASE_SYSTEM + " You are a competitive analyst. Only name real competitors you are confident exist; otherwise describe categories.",
    prompt: (ctx) =>
      `${brief(ctx)}\n\nYou have (or will be given) LIVE web sources. Write a competitor landscape citing those pages: direct competitors and substitutes, their pricing if the source states it, complaints, gaps we can own, a comparison table, three differentiation moves. Under 600 words. Do not invent competitor names or URLs that were not in the sources.\n\nEnd with development work we should ship to win. Prefer custom screens the incumbents have and we do not.\n${ROADMAP_INSTRUCTION}`,
    draft: (ctx) => {
      const c = ctx.company;
      return `# Competitor landscape: ${c.name}

## Categories of alternatives
- **Do-it-yourself:** spreadsheets, templates, generic tools. Free, but slow and error-prone.
- **Point tools:** established software that does part of "${c.idea}". Usually $30–$150 per month, built for bigger teams.
- **Services:** agencies and freelancers. $500+ per month, inconsistent quality.

## What customers complain about
- Too many features they never use.
- Set-up takes days and needs training.
- No one follows up; the tool waits for the user to remember.

## Comparison
| | ${c.name} | Typical incumbent |
| --- | --- | --- |
| Set-up | Minutes, guided | Days, manual |
| Works without you | Yes, runs every night | No, waits for input |
| Price | Simple monthly plan | Per-seat, tiered |
| Focus | ${c.targetCustomer || "one customer type"} | Everyone |

## Differentiation moves
1. Own one customer type completely: language, examples and templates for ${c.targetCustomer || "them"} only.
2. Sell the outcome, not the software: report results, not features.
3. Publish pricing and a two-minute set-up video on the landing page.

${draftBuildNext(c)}`;
    },
  },
  {
    key: "social",
    name: "Social Media",
    role: "Marketer",
    description: "Writes and schedules posts for X, LinkedIn and Instagram; publishes through your webhook when connected.",
    schedule: "Each cycle",
    credits: 1,
    document: "content_calendar",
    system: BASE_SYSTEM + " You are a founder-led content marketer. Posts must sound human, specific and free of hype and hashtags spam.",
    prompt: (ctx) =>
      `${brief(ctx)}\n\nWrite tomorrow's social content: 3 posts for X (under 260 characters each), 1 LinkedIn post (120–180 words), 1 Instagram caption, each under its own '### Platform: hook' heading and inside a fenced code block so it can be copied. Then a short 7-day theme calendar as a bullet list. Vary angles: story, insight, proof, question, offer.`,
    draft: (ctx) => {
      const c = ctx.company;
      return `# Social content for ${c.name}

### X: the problem
\`\`\`
Most ${c.targetCustomer || "small businesses"} lose hours every week to this: ${c.idea.toLowerCase()}. We're building ${c.name} so it happens automatically. Building in public, ask me anything.
\`\`\`

### X: the insight
\`\`\`
Nobody wants software. They want the thing done. That's why ${c.name} works while you sleep instead of waiting for you to log in.
\`\`\`

### X: the offer
\`\`\`
Looking for 5 ${c.targetCustomer || "early customers"} to try ${c.name} free for a month in exchange for honest feedback. Reply or DM.
\`\`\`

### LinkedIn: the story
\`\`\`
I started ${c.name} after watching ${c.targetCustomer || "people I know"} deal with the same problem again and again: ${c.idea.toLowerCase()}.

The fix is not another dashboard. It is something that does the work overnight and hands you a short summary in the morning.

We're onboarding a small first group. If this sounds like your week, send me a message.
\`\`\`

### Instagram: the caption
\`\`\`
Mornings should start with coffee, not catch-up. ${c.name} handles ${c.idea.toLowerCase()} while you sleep. Link in bio to join the first group.
\`\`\`

## 7-day theme calendar
- Mon: the problem, told as a story.
- Tue: a number or insight from research.
- Wed: behind the scenes of what shipped.
- Thu: a customer question and the answer.
- Fri: the offer and a clear ask.
- Sat: something personal from the founder.
- Sun: a recap of the week and the plan for the next.`;
    },
  },
  {
    key: "outreach",
    name: "Email Outreach",
    role: "Sales",
    description: "Writes a 3-email sequence, welcomes waitlist signups, and emails pasted leads (Resend, SMTP, or Sent).",
    schedule: "Each cycle",
    credits: 1,
    document: "outreach_sequence",
    system:
      BASE_SYSTEM +
      " You write short, respectful cold emails: one clear reason to reply, no fake personalisation, under 120 words each. " +
      "Sign every email as the company name only. Never use placeholders like [Your Name], [Name], or a Subject: line inside the body.",
    prompt: (ctx) =>
      `${brief(ctx)}\n\nWrite two sequences.\n\n1) Cold outreach for ${ctx.company.targetCustomer || "the target customer"} who have not opted in. For each use a '### Email N: <subject line>' heading followed by the body in a fenced code block. Use {{name}} and {{company}} placeholders. Email 1: the pain and a one-line ask. Email 2 (3 days later): proof or a specific example. Email 3 (7 days later): a polite close with an easy out.\n\n2) Waitlist nurture for people who already signed up on /c/${ctx.company.slug}. They opted in — do not pitch as if they are strangers. For each use a '### Waitlist N: <subject line>' heading and a fenced body. Waitlist 1: confirm they are on the list and what happens next. Waitlist 2: a useful example of the product. Waitlist 3: a gentle invite to start a paid plan or reply. Sign every email as ${ctx.company.name} only.\n\nFinish with a bullet list of 5 places the founder can find more leads to paste (do not invent email addresses).`,
    draft: (ctx) => {
      const c = ctx.company;
      return `# Outreach sequence: ${c.name}

### Email 1: Quick question about ${c.idea.toLowerCase().slice(0, 40)}
\`\`\`
Hi {{name}},

I'm building ${c.name}: ${c.idea.toLowerCase()} for ${c.targetCustomer || "businesses like {{company}}"}.

Does {{company}} handle this by hand today? If it costs you more than an hour a week, I'd like to show you what we do in a five-minute call. If not, no worries at all.

Thanks,
${c.name}
\`\`\`

### Email 2: How it works in practice
\`\`\`
Hi {{name}},

Following up on my note. Short version of how ${c.name} works: you set it up once, it runs every night, and you get a short summary in the morning.

Happy to set it up for {{company}} free for the first month in exchange for honest feedback. Worth a look?

${c.name}
\`\`\`

### Email 3: Closing the loop
\`\`\`
Hi {{name}},

Last note from me. If ${c.idea.toLowerCase()} isn't a priority right now, that's completely fine and I'll leave it here.

If it becomes one later, reply to this email and I'll get you set up the same day.

${c.name}
\`\`\`

### Waitlist 1: You're on the list for ${c.name}
\`\`\`
Hi {{name}},

You're on the waitlist for ${c.name}. We built it for ${c.targetCustomer || "people like you"}: ${c.idea}

The live product is at /c/${c.slug}. Reply to this email if you want early access or have a question.

${c.name}
\`\`\`

### Waitlist 2: How ${c.name} works
\`\`\`
Hi {{name}},

A short picture of ${c.name}: you join, we set it up around how you already work, and you get a clear next step instead of another tool to babysit.

If you want a walkthrough, reply with a time that suits you.

${c.name}
\`\`\`

### Waitlist 3: Ready when you are
\`\`\`
Hi {{name}},

Last note from the waitlist. You can start a paid plan at /c/${c.slug}/checkout whenever you are ready, or stay on the list and we will write when a seat opens.

If this is not useful, say so and we will stop.

${c.name}
\`\`\`

## Lead sources to add
- Google Maps listings for ${c.targetCustomer || "the target segment"} in your city.
- Members of the trade association or local chamber.
- Recent posts asking for recommendations in Facebook groups and Reddit.
- LinkedIn search by job title and company size.
- Directories, marketplaces and app-store listings in the niche. Do not invent the addresses — paste them in Workspace.`;
    },
  },
  {
    key: "support",
    name: "Customer Support",
    role: "Support",
    description: "Maintains the FAQ and drafts replies to every message in your inbox.",
    schedule: "Each cycle",
    credits: 1,
    document: "support_playbook",
    system:
      BASE_SYSTEM +
      " You are a warm, precise support lead. Replies are short, answer the question first, and end with one next step. " +
      "Sign every customer-facing reply as the company name followed by 'support'. Never use placeholders like [Your Name], [Name], or TODO.",
    prompt: (ctx) =>
      `${brief(ctx)}\n\nWrite the support playbook: tone guide (3 bullets), FAQ with 8 likely questions and answers, refund and cancellation policy, and an escalation rule. Under 600 words.`,
    draft: (ctx) => {
      const c = ctx.company;
      return `# Support playbook: ${c.name}

## Tone
- Answer the question in the first sentence.
- Plain words, no jargon, no exclamation marks.
- End every reply with one concrete next step.

## FAQ
**What does ${c.name} do?** ${c.idea}. It runs automatically and sends you a summary.

**Who is it for?** ${c.targetCustomer || "Small businesses and teams who want this handled without extra staff."}

**How long does set-up take?** Under ten minutes. You answer a few questions and the system takes it from there.

**What does it cost?** A simple monthly subscription with a free trial. Pricing is on the website and there are no set-up fees.

**Can I cancel?** Yes, any time from your billing page. You keep access until the end of the paid period.

**Is my data safe?** Data is stored privately for your account and never sold. You can export or delete it on request.

**Do I need technical skills?** No. If you can fill in a form, you can use ${c.name}.

**What if something goes wrong?** Reply to any email from us; a human reads every message within one business day.

## Refunds and cancellation
Cancel any time. Full refund within 14 days of the first payment, no questions asked.

## Escalation
Anything involving billing disputes, legal wording or an angry customer goes to the founder the same day.`;
    },
  },
  {
    key: "ads",
    name: "Ad Manager",
    role: "Paid growth",
    description: "Plans and writes Meta and Google ad campaigns with budgets and targeting. Pro plans and up.",
    schedule: "Each cycle (Pro+)",
    credits: 2,
    document: "ad_plan",
    premium: true,
    system: BASE_SYSTEM + " You are a performance marketer who starts with tiny budgets and kills losers fast.",
    prompt: (ctx) =>
      `${brief(ctx)}\n\nWrite a paid acquisition plan: a $10/day test structure across Meta and Google, audiences/keywords, 3 ad variations per channel (headline + primary text) each in a fenced code block, the landing page changes needed, and kill/scale rules with target CPA. Under 600 words.`,
    draft: (ctx) => {
      const c = ctx.company;
      return `# Ad plan: ${c.name}

## Test structure ($10/day for 14 days)
- Meta: 1 campaign, 2 ad sets (interest audience vs. broad), 3 ads each.
- Google Search: 1 campaign, exact-match keywords around "${c.idea.toLowerCase()}".

## Audiences and keywords
- Meta interests: small business owners, the trade or niche of ${c.targetCustomer || "the target customer"}, competitor tools.
- Google keywords: "[problem] software", "[problem] for [customer type]", "how to [problem]".

## Meta ads
\`\`\`
Headline: ${c.idea}
Primary text: Built for ${c.targetCustomer || "busy owners"}. Set it up in ten minutes; it runs every night. Try it free.
\`\`\`
\`\`\`
Headline: Stop doing this by hand
Primary text: ${c.name} handles ${c.idea.toLowerCase()} automatically. You get a morning summary. Free trial, cancel any time.
\`\`\`
\`\`\`
Headline: Your mornings, back
Primary text: ${c.targetCustomer || "Owners"} use ${c.name} so the work is done before they open. See how in two minutes.
\`\`\`

## Google ads
\`\`\`
Headline: ${c.name} | ${c.idea.slice(0, 30)}
Description: Set up in minutes. Runs nightly. Free trial, no card required.
\`\`\`

## Landing page changes
- Headline matches the ad promise word for word.
- One call to action above the fold.
- Pricing visible without scrolling on mobile.

## Rules
- Kill any ad with no click-through after $15 spent.
- Target cost per sign-up under $8; scale budget 30% a day when under target for three days.`;
    },
  },
  {
    key: "finance",
    name: "Finance",
    role: "CFO",
    description: "Turns your ledger into a P&L, cash position and runway, and flags what to change.",
    schedule: "Each cycle",
    credits: 1,
    document: "finance_report",
    system: BASE_SYSTEM + " You are a careful CFO for an early-stage company. Numbers must come only from the ledger provided.",
    prompt: (ctx) => {
      const l = ctx.company.ledger;
      const s = ledgerSummary(l);
      const lines = l
        .slice(-60)
        .map((e) => `${e.date} | ${e.kind} | ${e.label} | ${e.amount}`)
        .join("\n");
      return `${brief(ctx)}\n\nLedger (date | kind | label | amount USD):\n${lines || "(empty)"}\n\nTotals: revenue ${s.revenue}, expenses ${s.expenses}, net ${s.net}.\nCheckout and waitlist numbers also live on the company product at /c/${ctx.company.slug}. Count revenue from the ledger only.\n\nWrite a finance report: P&L summary table, monthly burn and runway (state assumptions), pricing and unit-economics observations, and 3 recommended actions. If the ledger is empty, explain what to log and propose a starting budget. Under 500 words.`;
    },
    draft: (ctx) => {
      const c = ctx.company;
      const s = ledgerSummary(c.ledger);
      const months = c.ledger.length ? new Set(c.ledger.map((e) => e.date.slice(0, 7))).size || 1 : 1;
      const burn = s.expenses / months;
      return `# Finance report: ${c.name}

## Profit and loss (all time)
| Line | Amount |
| --- | --- |
| Revenue | ${money(s.revenue)} |
| Expenses | ${money(s.expenses)} |
| Net | ${money(s.net)} |

## Burn and runway
- Average monthly expenses: ${money(burn)} across ${months} month${months === 1 ? "" : "s"} of records.
- ${s.net >= 0 ? "The company is cash-positive on recorded activity." : `At this burn the recorded net deficit of ${money(-s.net)} needs to be covered by revenue or founder cash.`}
${c.ledger.length ? "" : "- The ledger is empty. Log every subscription, domain, tool and payment received so this report becomes useful."}

## Unit economics
- Keep fixed monthly costs under $50 until the first ten paying customers.
- Price so that one customer covers all tooling; three customers cover a paid ad test.

## Recommended actions
1. Record every expense and payment the day it happens.
2. Set a price and put it on the website this week.
3. Review this report every Monday and cut any tool unused for 30 days.`;
    },
  },
  {
    key: "engineer",
    name: "Engineer",
    role: "Builder",
    description:
      "Turns the idea into a complete product, then writes new screens and tables from Research (live web + custom codegen), not only catalog toggles. One task per cycle. The backlog never empties.",
    schedule: "Each cycle",
    credits: 1,
    document: "website_spec",
    system:
      "You are the founding engineer of this company. You ship working product: schema, seed data, brand, website, app screens and accounts. Write a short Markdown status note about the one task you just completed. Never invent cloud accounts you did not provision.",
    prompt: (ctx) =>
      `${brief(ctx, "compact")}\n\nWrite a short status note for the next product increment of ${ctx.company.name}. The live product is /c/${ctx.company.slug}/app. Mention the data model (entities), schema, brand, website and what should be improved next. Under 250 words.`,
    draft: (ctx) =>
      `# ${ctx.company.name} build status\n\nThe working product is live at /c/${ctx.company.slug}/app. Research keeps deciding what would make this product successful (chatbot, agents, knowledge — whatever THIS idea needs) and queues it. The Engineer ships one of those tasks every cycle. When the list is empty it is refilled.`,
  },
];

export const AGENT_BY_KEY = Object.fromEntries(AGENTS.map((a) => [a.key, a])) as Record<AgentKey, AgentDefinition>;

export function landingPageHtml(c: Company): string {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const name = esc(c.name);
  const idea = esc(c.idea);
  const customer = esc(c.targetCustomer || "busy teams");
  const description = esc(c.description || `${c.name} handles ${c.idea.toLowerCase()} so you can focus on the work only you can do.`);
  const price = Math.round((inferMonthlyPriceCents(c.idea, c.description, c.targetCustomer) ?? 2900) / 100);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${name}: ${idea}</title>
<meta name="description" content="${description}">
<style>
  :root{--ink:#0f172a;--muted:#475569;--bg:#ffffff;--soft:#f1f5f9;--brand:#4f46e5;--brand-ink:#ffffff;--ring:#e2e8f0}
  *{box-sizing:border-box}body{margin:0;font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:var(--ink);background:var(--bg);line-height:1.55}
  .wrap{max-width:1040px;margin:0 auto;padding:0 20px}
  header{display:flex;align-items:center;justify-content:space-between;height:64px}
  .logo{font-weight:700;letter-spacing:-.01em;display:flex;align-items:center;gap:10px}
  .logo span{display:inline-block;width:28px;height:28px;border-radius:8px;background:linear-gradient(135deg,var(--brand),#a855f7)}
  .btn{display:inline-block;padding:12px 20px;border-radius:12px;font-weight:600;text-decoration:none;background:var(--brand);color:var(--brand-ink)}
  .btn.ghost{background:transparent;color:var(--ink);border:1px solid var(--ring)}
  .hero{padding:72px 0 56px;display:grid;gap:36px;grid-template-columns:1fr}
  @media(min-width:860px){.hero{grid-template-columns:1.1fr .9fr;align-items:center}}
  h1{font-size:clamp(34px,5vw,54px);line-height:1.08;letter-spacing:-.02em;margin:16px 0}
  .lead{font-size:19px;color:var(--muted);max-width:560px}
  .pill{display:inline-block;font-size:13px;font-weight:600;padding:6px 12px;border-radius:999px;background:var(--soft);color:var(--muted)}
  .card{background:var(--soft);border-radius:24px;padding:28px}
  .mock{background:#fff;border-radius:16px;padding:20px;box-shadow:0 10px 40px rgba(15,23,42,.08)}
  .mock .row{display:flex;justify-content:space-between;padding:12px 0;border-bottom:1px solid var(--ring);font-size:14px}
  .mock .row:last-child{border:0}.ok{color:#059669;font-weight:600}
  section{padding:56px 0}h2{font-size:32px;letter-spacing:-.02em;margin:0 0 12px}
  .grid{display:grid;gap:18px;grid-template-columns:1fr}@media(min-width:760px){.grid{grid-template-columns:repeat(3,1fr)}}
  .step{border:1px solid var(--ring);border-radius:18px;padding:22px}.step b{display:block;font-size:13px;color:var(--brand);margin-bottom:8px}
  .price{border:2px solid var(--brand);border-radius:24px;padding:32px;max-width:420px}
  .price .amt{font-size:44px;font-weight:800;letter-spacing:-.03em}.price ul{padding-left:18px;color:var(--muted)}
  details{border-bottom:1px solid var(--ring);padding:14px 0}summary{font-weight:600;cursor:pointer}
  footer{padding:36px 0;color:var(--muted);font-size:14px;border-top:1px solid var(--ring)}
</style>
</head>
<body>
<div class="wrap">
  <header><div class="logo"><span></span>${name}</div><div><a class="btn ghost" href="#pricing">Pricing</a> <a class="btn" href="#app">Open the product</a></div></header>
  <section class="hero">
    <div>
      <span class="pill">For ${customer}</span>
      <h1>${idea}. Done while you sleep.</h1>
      <p class="lead">${description}</p>
      <p><a class="btn" href="#join">Join waitlist</a> &nbsp; <a class="btn ghost" href="#app">Open the product</a></p>
      <p style="color:var(--muted);font-size:14px">Set up in ten minutes. Cancel any time.</p>
    </div>
    <div class="card"><div class="mock">
      <div class="row"><span>Overnight run</span><span class="ok">Complete</span></div>
      <div class="row"><span>Items handled</span><span>27</span></div>
      <div class="row"><span>Needs your attention</span><span>2</span></div>
      <div class="row"><span>Morning summary</span><span class="ok">Sent 7:00 am</span></div>
    </div></div>
  </section>
  <section id="problem"><h2>The problem</h2><p class="lead">${customer} lose hours every week to ${idea.toLowerCase()}. It gets done late, gets done wrong, or does not get done at all. ${name} makes it automatic.</p></section>
  <section id="how"><h2>How it works</h2><div class="grid">
    <div class="step"><b>STEP 1</b><strong>Tell us about your business</strong><p>Answer a few questions. No integrations or technical set-up needed to start.</p></div>
    <div class="step"><b>STEP 2</b><strong>It runs every night</strong><p>${name} does the work automatically and keeps a record of everything it did.</p></div>
    <div class="step"><b>STEP 3</b><strong>Read your morning summary</strong><p>One short email: what got done, what needs you, and what happens next.</p></div>
  </div></section>
  <section id="pricing"><h2>Simple pricing</h2><div class="price">
    <div>Monthly plan</div><div class="amt">$${price}<span style="font-size:16px;font-weight:500;color:var(--muted)">/month</span></div>
    <ul><li>Unlimited nightly runs</li><li>Morning summary by email</li><li>Human support within one business day</li><li>14-day free trial, no card required</li></ul>
    <a class="btn" href="#join">Start free trial</a>
  </div></section>
  <section id="faq"><h2>Questions</h2>
    <details><summary>Do I need technical skills?</summary><p>No. If you can fill in a form, you can use ${name}.</p></details>
    <details><summary>What if it makes a mistake?</summary><p>Everything is logged and reversible, and a human reviews anything flagged.</p></details>
    <details><summary>Can I cancel?</summary><p>Yes, any time. You keep access until the end of your paid period.</p></details>
    <details><summary>Is my data safe?</summary><p>Your data is stored privately for your account and never sold.</p></details>
  </section>
  <footer>© ${new Date().getFullYear()} ${name}. ${idea}.</footer>
</div>
</body>
</html>`;
}

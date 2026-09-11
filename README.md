# Nightshift + TapReview

One Next.js app, three products, built to run at zero cost by one person:

- **Nightshift** (`/nightshift`): "AI that runs your company while you sleep." Describe a company; Nightshift **provisions the product stack immediately** (hosted site, working app, company database, waitlist, checkout, admin, downloadable repo) then nine AI agents start and keep running 24/7. They leave documents behind, email leads, draft support replies and write a morning plan. Tiered credits ($20 / $50 / $200 / $500 / $1,000 per month) via Stripe; bring your own model key or run in draft mode.
- **TapReview** (`/`): a smart review link and QR code for local businesses that turns happy customers into Google reviews and routes unhappy ones to a private inbox. Free for one location, Pro at $19/month.
- **FlowForge** (`/admin`): the owner's private automation engine (cron/webhook workflows with email and HTTP steps), password-protected. It powers alert emails and is sellable as an automation-setup service.

## Nightshift in two minutes

1. Sign up at `/signup?next=/nightshift/dashboard/new`, or log in and open `/nightshift`.
2. Create a company: name, idea, target customer, timezone. Auto-run 24/7 is on by default (hourly, every 4 hours, or once a night are optional). Saving **provisions the stack** before agents run.
3. The public product is live at `/c/<slug>` (marketing site + waitlist) and the working app at `/c/<slug>/app`. Checkout is `/c/<slug>/checkout`. Login is `/c/<slug>/login`. The Engineer turns the idea into a **product spec, schema, brand, website and working screens**, then takes **one task from a never-empty backlog** every cycle. Open the **Stack** tab for hosting, database, source ZIP, email identity, payments, admin and the live build plan.
4. Feed the agents real inputs in **Workspace**: waitlist signups from the public site are emailed immediately (Waitlist 1, then follow-ups), paste extra leads (Outreach sends the cold sequence — Resend, SMTP, or the in-app Sent folder), paste customer messages (Support drafts replies at once), log revenue and expenses (Finance reports on them). Checkout also writes revenue to the ledger. Nightshift does **not** scrape or invent stranger emails.
5. Auto 24/7 starts the next cycle about 15 minutes after the last one finishes (while the server is up). From 18:00 the CEO writes the evening summary (at the end of a cycle if that hour was missed, and on the next minute tick otherwise). **Research** fetches live web pages (DuckDuckGo + Wikipedia + page text), cites them, and queues development tasks — custom screens the sources imply, or catalog modules (chat, agents, knowledge) if they are not live yet. **Engineer** ships one item per cycle: catalog modules are turned on; custom tasks are **written as a new screen + optional table + source files** under `data/apps/<slug>/src/screens`. When the list is empty it is refilled. Other agents fall back to a structured draft after ~110 seconds.

**Company stack (the Polsia piece).** Polsia's product thesis is "provision everything, ask nothing": GitHub, Neon, Render, Postmark, Stripe, a `*.polsia.app` URL. Nightshift does the same job without locking you into someone else's cloud accounts:

| Resource | What you get |
| --- | --- |
| Hosting | This server, public URL `/c/<slug>` (working product `/c/<slug>/app`; legacy `/nightshift/site/<slug>` redirects here) |
| Database | Per-company file under `data/apps/<slug>/` (waitlist, customers, orders, spec-driven tables, `schema.sql` + `seed.sql`) |
| Source | Downloadable ZIP (landing, schema, `src/screens`, Dockerfile, render.yaml, RESEARCH.md). Optional private GitHub repo if `GITHUB_TOKEN` + `NIGHTSHIFT_GITHUB_PUSH=true` |
| Email | Outbox, or your Resend / SMTP (Resend is the free Postmark equivalent). From-name is the company. Inbound is Workspace |
| Payments | Mock checkout for testing, or Stripe Checkout with `STRIPE_SECRET_KEY`. **0% platform take** |
| Auth + admin | Built-in modules. Agents do not invent login or billing |

We do **not** invent Render/Neon/GitHub cloud projects. The ZIP includes `schema.sql` (Neon/Postgres), `Dockerfile` and `render.yaml` so you can deploy it. GitHub publish is opt-in with `GITHUB_TOKEN` and `NIGHTSHIFT_GITHUB_PUSH=true`. The Engineer must pass a deploy health check or the task is marked failed.

**Credits.** One credit = one full cycle or one on-demand agent run. Trial 10, Standard 20, Pro 50 (+ Ad Manager, 3 companies), Max 200, Max 2 500, Max 3 1,000; reset monthly. Set `NIGHTSHIFT_UNLIMITED=true` to give every account unlimited companies and credits (the default on this machine so you can test freely). Put your own email in `NIGHTSHIFT_OWNER_EMAILS` to keep yours unlimited after you turn that flag off.

**Models.** Set `AI_API_KEY` + `AI_BASE_URL` + `AI_MODEL` for any OpenAI-compatible API. Default on OpenRouter is the free `poolside/laguna-s-2.1:free` (HTML + research both worked in live tests); if that is rate-limited the client tries Nemotron Nano and `openrouter/free`. Groq and Gemini have their own free tiers with higher daily limits; Ollama runs locally with no key. Paid `openai/gpt-4o-mini` on an empty OpenRouter wallet returns 402 and is skipped. With nothing set, agents run in draft mode.

**Side effects.** Creating a company provisions `/c/<slug>` with waitlist, checkout, customer login and a working app at `/c/<slug>/app` built from the idea (entities, seed data, brand). Engineer ships one backlog item per cycle and refills the plan when it empties. Waitlist joiners get a welcome email immediately; outreach emails up to 8 new leads per run (Resend, SMTP, or Sent). Social publishes to Workspace and optionally a webhook. Ad Manager launches campaigns in Workspace (pause/copy/export; optional ads webhook). Morning plans go to Sent and to email when delivery is connected.

Set `PRIMARY_PRODUCT=nightshift` to serve the Nightshift landing page at `/`.

To take card payments, set `STRIPE_SECRET_KEY` (Checkout Sessions) or Payment Links. Until then, plans can be activated on the server with `NIGHTSHIFT_SELF_CHECKOUT`.

## What customers get

1. Sign up, name the business, paste the Google review link. A short link (`/r/<slug>`) and QR code are generated instantly.
2. Print the ready-made A5 QR sign; copy the text message, email and receipt-footer scripts from the share kit.
3. Customers tap a star. 4–5 stars are invited to post on Google. 1–3 stars are asked to tell the owner privately first (the Google link stays visible on every screen, which keeps the flow within Google's review-solicitation policy).
4. Dashboard shows scans, average rating, click-through to Google, a rating breakdown, scans by source (QR, text, email, receipt), and a private feedback inbox with resolve tracking.
5. Pro: up to 10 locations, no TapReview branding, instant email alerts on low ratings.
6. Password reset by email (`/forgot`); in mock-email mode the link is shown on screen outside production.

## Run it locally

Requires Node 20+ and pnpm (`corepack enable`).

```bash
pnpm install
pnpm dev          # http://localhost:4820
```

No demo data ships with the repo: create an account at `/signup`, add a location, and open its rating page with `?preview=1` to try the customer flow without recording stats.

Production:

```bash
pnpm build
pnpm start        # port 4820
```

Keep the process running (pm2, systemd, Docker, or a free-tier VM). It needs a writable `data/` directory and, for automation schedules, an always-on process. Serverless hosts (Vercel, Netlify) are not a fit without swapping the JSON store for a hosted database.

## Configuration

Copy `.env.example` to `.env.local`. Everything is optional for local use.

| Variable | Purpose |
| --- | --- |
| `ADMIN_PASSWORD` | Locks the owner admin area. **Set this before deploying.** |
| `STRIPE_PAYMENT_LINK`, `STRIPE_WEBHOOK_SECRET` | Enables Pro checkout and automatic plan sync. |
| `STRIPE_CUSTOMER_PORTAL_LINK` | Lets Pro users manage or cancel their own subscription. |
| `PUBLIC_URL` | Stable base URL for QR codes and share links. |
| `SMTP_*` | Real email delivery for alerts. Without it, emails are logged (mock mode). |
| `WEBHOOK_SECRET` | Protects automation webhook triggers. |
| `FLOWFORGE_DATA_DIR` | Data directory (default `./data`). |
| `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` / `ANTHROPIC_API_KEY` | Model for Nightshift agents. Unset = draft mode. |
| `NIGHTSHIFT_UNLIMITED` | `true` gives every account unlimited companies, credits and Ad Manager. |
| `NIGHTSHIFT_OWNER_EMAILS` | Accounts that stay unlimited even when `NIGHTSHIFT_UNLIMITED` is off. |
| `NIGHTSHIFT_SELF_CHECKOUT` | Instant plan activation when Stripe is not set (default on while unlimited). |
| `STRIPE_SECRET_KEY` | Creates real Stripe Checkout sessions for Nightshift tiers. |
| `RESEND_API_KEY` | Delivers outreach and morning plans through Resend. |
| `SOCIAL_WEBHOOK_URL` | Extra push of published posts (Zapier/Make/Buffer). Posts always land in Workspace. |
| `ADS_WEBHOOK_URL` | Optional push of launched campaigns. |
| `STRIPE_LINK_STANDARD` … `STRIPE_LINK_MAX3` | Optional Payment Links instead of Checkout Sessions. |
| `PRIMARY_PRODUCT` | `nightshift` serves the Nightshift landing page at `/`. |
| `NEON_API_KEY` | Neon CLI auth when `neon login` (browser OAuth) is not available. |
| `DATABASE_URL` | Written by `neon env pull` after the project is linked and deployed. The app still uses `data/` until you wire Postgres. |

## Neon

This directory is set up for Neon project `twilight-sound-38715461`, branch `production`.

| File | Role |
| --- | --- |
| `neon.ts` | Branch policy (`defineConfig({})`). Applied with `neon deploy`. |
| `.neon` | Local pin of project + branch. |
| `.cursor/mcp.json` | Neon MCP at `https://mcp.neon.tech/mcp?projectId=twilight-sound-38715461` (OAuth on first use). |
| `.agents/skills/` | Neon agent skills installed with `neon skills -y`. |

CLI is `neon` (npm package `neon`). Skills need **Node.js 22.20+**.

```bash
npm i -g neon@latest
neon login          # or: export NEON_API_KEY=napi_…
neon skills -y
neon mcp -y --oauth --agent cursor --project --project-id twilight-sound-38715461
neon link --project-id twilight-sound-38715461 --branch production -y
neon config init --services none
neon deploy
```

`neon link` and `neon deploy` call the Neon API, so they need a completed `neon login` or `NEON_API_KEY`. This cloud VM has no Neon session, so those two commands cannot finish until you sign in.

## Taking payments (10 minutes, free)

1. Create a Stripe account. In **Payment Links**, create a product "TapReview Pro" at $19/month recurring and copy the link.
2. In **Developers → Webhooks**, add an endpoint `https://yourdomain.com/api/stripe/webhook` with events `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`. Copy the signing secret.
3. Put both in `.env.local` as `STRIPE_PAYMENT_LINK` and `STRIPE_WEBHOOK_SECRET`, restart.

The billing page appends the user's id and email to the Payment Link; the webhook maps the purchase back to the account and flips the plan. No Stripe SDK, no card data touches the server.

## Deploying (pick one)

The app needs one always-on Node process and a writable data directory. Serverless hosts (Vercel, Netlify) are not a fit.

**Fly.io** (free allowance covers one small machine):

```bash
fly launch --no-deploy --copy-config
fly volumes create data --size 1
fly secrets set ADMIN_PASSWORD=... PUBLIC_URL=https://<app>.fly.dev STRIPE_PAYMENT_LINK=... STRIPE_WEBHOOK_SECRET=...
fly deploy
```

**Docker** anywhere:

```bash
docker build -t tapreview .
docker run -d -p 4820:4820 -v tapreview-data:/data --env-file .env.local tapreview
```

**Plain VM** (Oracle Cloud Always Free, any Ubuntu box) — installs Node, builds, registers a systemd service and optional HTTPS via Caddy:

```bash
REPO_URL=https://github.com/you/tapreview.git DOMAIN=reviews.yourdomain.com bash deploy/vm-setup.sh
```

After deploying, set `PUBLIC_URL` so QR codes and share links point at the real domain, then open `/admin/launch` for the go-live checklist and ready-to-post copy.

## Getting customers

The product is self-serve, so distribution is the whole job. Zero-cost channels that fit this product:

- **Local business groups** on Facebook and Reddit (r/smallbusiness, r/sweatystartup, trade-specific groups). Post the free QR sign, not the product.
- **Google Business Profile communities and forums**, where owners ask "how do I get more reviews" daily.
- **Directories**: Product Hunt, AlternativeTo, SaaSHub, "free QR code for Google reviews" listings.
- **Printed QR stands** sold on Etsy/eBay that ship with a free TapReview account — a physical wedge into a digital subscription.
- **Web designers and agencies**: offer Pro at cost as part of their website-care plans.

Realistic maths: at $19/month, 50 Pro customers is ~$950 MRR. Free-to-Pro conversion for tools like this is typically 3–8%, so plan for 600–1,500 free sign-ups to reach that.

## Owner admin (FlowForge)

`/admin` shows sign-ups, Pro customers, MRR and the automation engine. `/workflows` lets you build cron- or webhook-triggered workflows with email, HTTP, condition, delay, set and log steps; `/runs` shows every execution log; `/monetize` is a playbook for selling automation setups as a side service. See `src/lib/engine/` for the engine and `src/lib/engine/templates.ts` for the sellable templates.

## API

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/r/:slug/event` | Record a rating (`{type:"rating",rating:1-5}`) or Google click (`{type:"google_click"}`) |
| `POST` | `/api/r/:slug/feedback` | Submit private feedback |
| `GET` | `/api/qr/:slug?format=svg\|png&size=&download=1` | QR code for the rating page |
| `POST` | `/api/stripe/webhook` | Stripe plan sync (signature verified) |
| `GET/POST` | `/api/hooks/:id` | Public trigger for automation workflows |
| `*` | `/api/workflows`, `/api/runs`, `/api/status` | Automation admin API (requires admin cookie) |

## Project layout

```
src/
  app/
    (product)/            TapReview landing, signup, login, dashboard, billing
    (nightshift)/         Nightshift landing, company dashboards, billing, public generated sites
    (public)/r/[slug]/    customer-facing rating page
    (admin)/              FlowForge owner area (/admin, /workflows, /runs, /monetize)
    (auth)/admin/login/   owner password login
    api/                  route handlers
  components/reviews/     TapReview UI
  components/nightshift/  Nightshift UI (markdown renderer, run controls, forms)
  components/             FlowForge UI + shadcn/ui primitives
  lib/reviews/            store, auth, actions, billing, types (accounts are shared by both products)
  lib/nightshift/         agents (prompts + drafts), runner, scheduler, AI client, store, tiers, actions
  lib/engine/             automation engine (store, executor, scheduler, templates)
  lib/json-db.ts          atomic JSON file persistence
  proxy.ts                admin route guard + primary-product switch
  instrumentation.ts      arms cron schedules and the Nightshift hourly scheduler on boot
```

Stack: Next.js 16 (App Router, Server Actions), TypeScript, Tailwind CSS 4, shadcn/ui, qrcode, croner, nodemailer.

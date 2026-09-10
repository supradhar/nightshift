# FlowForge

A self-hosted automation engine you can run for free and sell as a monthly service.

FlowForge runs workflows made of a **trigger** (webhook, cron schedule, or manual) and a list of **steps** (send email, HTTP request, condition, set variable, delay, log). Everything is templated with `{{payload.field}}`, `{{vars.name}}` and `{{steps.name.data}}`, so one workflow can be cloned per client with different variables. It stores data in a JSON file, needs no database, and every external dependency has a free tier.

It ships with five workflows that are already priced and aimed at a specific buyer:

| Template | Sell to | Charge |
| --- | --- | --- |
| Instant lead follow-up | Local service businesses | $99–199 / mo |
| Overdue invoice chaser | Freelancers, agencies, trades | $49–99 / mo |
| Google review request | Anyone ranking on Google Maps | $79 / mo per location |
| Website down alert | Web designers with client sites | $29–49 / mo per site |
| Daily KPI digest | E-commerce owners, agencies | $49–149 / mo |

The **Monetize** page in the app has the offer, pricing ladder, outreach scripts (email, DM, phone, Fiverr listing) and a step-by-step plan for landing the first paying client.

## Run it locally

Requires Node 20+ and pnpm (`corepack enable` gives you pnpm).

```bash
pnpm install
pnpm dev
```

Open [http://localhost:4820](http://localhost:4820). No configuration is required: email steps run in **mock mode** (logged, not sent) until you add SMTP credentials.

Production:

```bash
pnpm build
pnpm start   # serves on port 4820
```

Keep the process running (pm2, systemd, Docker, or a free-tier VM). Schedules live inside the Node process, so it must be always-on for cron triggers to fire.

## Configuration

Copy `.env.example` to `.env.local`. Every variable is optional.

| Variable | Purpose |
| --- | --- |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`, `SMTP_FROM` | Real email delivery. Free senders: Brevo (300/day), Resend (3,000/month), Gmail app password. |
| `WEBHOOK_SECRET` | If set, webhook calls must include it as `x-webhook-secret` header or `?secret=` query param. |
| `PUBLIC_URL` | Base URL shown in webhook links (defaults to the request host). |
| `FLOWFORGE_DATA_DIR` | Where `flowforge.json` is written (defaults to `./data`). |

## How a workflow runs

1. **Trigger** — `POST /api/hooks/<workflow-id>` with JSON or form data (becomes `payload`), a cron schedule, or the **Run now** button (optionally with a test payload).
2. **Steps** run top to bottom with a shared context:
   - `payload.*` — data sent to the webhook / test payload
   - `vars.*` — per-workflow variables (business name, links, API keys)
   - `steps.<saveAs>.status|ok|ms|data` — saved HTTP responses (JSON is parsed so `{{steps.report.data.total}}` works)
   - `now`, `today`, `workflow.name`, `run.id`
3. A **condition** that fails stops the run (status `stopped`). A step that throws marks the run `failed`. HTTP steps can be set to *continue on error* so failures become data (used by the uptime monitor).
4. Every run is stored with a full log and shown on the **Runs** page.

## API

| Method | Path | Description |
| --- | --- | --- |
| `GET` / `POST` | `/api/workflows` | List / create |
| `GET` / `PUT` / `PATCH` / `DELETE` | `/api/workflows/:id` | Read / replace / toggle `enabled` / delete |
| `POST` | `/api/workflows/:id/run` | Run now; JSON body becomes `payload` |
| `GET` / `POST` | `/api/hooks/:id` | Public webhook trigger |
| `GET` | `/api/runs?workflowId=&limit=` | Run history |
| `GET` | `/api/status` | Email mode, armed schedules, stats |

## Deploying for free

The app needs one always-on Node process (for cron schedules) and a writable disk (for `data/`). Good zero-cost options:

- **Oracle Cloud Always Free** VM (ARM, 24 GB RAM) — `pnpm build && pnpm start` behind pm2 or systemd
- **Fly.io** or **Render** free instance with a small persistent volume
- Your own laptop or a spare mini-PC for the first clients

Serverless platforms (Vercel, Netlify) will serve the UI and webhooks but will not keep cron schedules alive and have a read-only filesystem, so they are not a fit without swapping the JSON store for a hosted database.

## Project layout

```
src/
  app/                 Next.js pages and API routes
    api/workflows/     CRUD + run
    api/hooks/[id]/    public webhook trigger
    workflows/         list, template picker, editor
    runs/              run history
    monetize/          revenue playbook
  components/          UI (shadcn/ui primitives in components/ui)
  lib/engine/
    types.ts           Workflow, Step, Trigger, Run
    store.ts           JSON file persistence
    executor.ts        runs steps, writes logs
    scheduler.ts       croner-based cron jobs
    template.ts        {{path}} rendering
    templates.ts       the five sellable workflow templates
    validate.ts        request validation
  instrumentation.ts   arms schedules on server start
```

Stack: Next.js 16 (App Router), TypeScript, Tailwind CSS 4, shadcn/ui, croner, nodemailer.

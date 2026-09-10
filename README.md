# TapReview

A self-serve micro-SaaS for local businesses: a smart review link and QR code that turns happy customers into Google reviews and routes unhappy ones to a private inbox. Free plan for one location, Pro at $19/month via Stripe. Built to be run at zero cost by one person.

The same repo also contains **FlowForge**, a private automation engine for the owner (cron/webhook workflows with email and HTTP steps), protected behind `/admin`. It powers the low-rating alert emails and is available for selling automation setups as a service.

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
    (product)/            landing, signup, login, dashboard, billing
    (public)/r/[slug]/    customer-facing rating page
    (admin)/              FlowForge owner area (/admin, /workflows, /runs, /monetize)
    (auth)/admin/login/   owner password login
    api/                  route handlers
  components/reviews/     TapReview UI
  components/             FlowForge UI + shadcn/ui primitives
  lib/reviews/            store, auth, actions, billing, types
  lib/engine/             automation engine (store, executor, scheduler, templates)
  lib/json-db.ts          atomic JSON file persistence
  proxy.ts                admin route guard
  instrumentation.ts      arms cron schedules on boot
```

Stack: Next.js 16 (App Router, Server Actions), TypeScript, Tailwind CSS 4, shadcn/ui, qrcode, croner, nodemailer.

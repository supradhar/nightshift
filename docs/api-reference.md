# API Reference

All JSON API endpoints validate payloads with `src/lib/platform/validation.ts` and return structured `{ error: string }` payloads on 4xx/5xx responses.

## Observability & Health

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/status` | Admin cookie (if set) | Automation engine status & scheduled jobs |
| `GET` | `/api/metrics` | Public | Prometheus exposition (`?format=json` for JSON snapshot) |

## Company Runtime APIs (`/api/c/[slug]/*`)

Runtime APIs accept **any** of: founder session cookie, product customer session cookie, or `Authorization: Bearer ns_live_<key>` scoped API key.

| Method | Path | Scope | Description |
| --- | --- | --- | --- |
| `GET` | `/api/c/[slug]/openapi` | Public | OpenAPI 3.1.0 specification for this company |
| `GET` | `/api/c/[slug]/calendar.ics` | Public | RFC-5545 iCalendar feed of dated entity records |
| `GET/POST/PATCH` | `/api/c/[slug]/crm` | `read` / `write` | Manage CRM deals, weighted pipeline forecast, and notes |
| `GET/POST/DELETE` | `/api/c/[slug]/webhooks` | `webhooks` | Register HMAC-SHA256 webhooks, toggle, delete, or dispatch `test.ping` |
| `GET` | `/api/c/[slug]/audit` | `read` | Hash-chained audit ledger (`?format=csv` for sanitized CSV export) |
| `GET/POST` | `/api/c/[slug]/billing` | `billing` | Billing metrics, promo code creation, and invoice refunds |
| `GET/POST` | `/api/c/[slug]/forms` | Public submit / `write` | Intake form definitions, honeypot-protected submissions, CSV export |
| `GET/POST/DELETE` | `/api/c/[slug]/keys` | `admin` | Issue, list, and revoke SHA-256 hashed API keys |

## Nightshift Intelligence APIs (`/api/nightshift/[slug]/*`)

Requires authenticated Nightshift founder session owning `[slug]`.

- `GET /api/nightshift/[slug]/evaluate` — Vertical classification, brief gaps, rubric quality scorecard, and credit runway forecast.
- `GET /api/nightshift/[slug]/search?q=...` — BM25 full-text search & heading-aware chunk retrieval across docs, brief files, and knowledge base.
- `GET/POST /api/nightshift/[slug]/finance` — Monthly P&L, bank CSV categorizer/dedup, and 12-month unit-economics projection.
- `GET/POST /api/nightshift/[slug]/growth` — Landing HTML SEO/conversion audit and ICE-scored experiment backlog.
- `GET/POST /api/nightshift/[slug]/memory` — Episodic memory graph recall and storage.
- `GET/POST /api/nightshift/[slug]/comms` — Outreach sequence funnel, domain warm-up schedule, subject scorer, and DNS checklist.
- `POST /api/nightshift/[slug]/sandbox` — Zero-credit agent prompt budget preview and buyer persona resonance check.
- `GET /api/nightshift/[slug]/repurpose` — Repurpose mission/research docs into X threads, LinkedIn posts, and Product Hunt kits.

## TapReview & FlowForge Admin APIs

- `GET /api/r/[slug]/badge` — Dynamic SVG reputation badge for embedding on websites.
- `GET /api/reviews/export?kind=fleet|feedback&format=csv|json` — Export Wilson-ranked fleet metrics or triaged feedback.
- `GET/POST /api/reviews/campaigns` — Create policy-checked attribution & A/B tagline experiments.
- `POST /api/reviews/import` — Validate and bulk-import locations from CSV.
- `POST /api/workflows/[id]/simulate` — Run DAG dependency check, dry-run simulation, and next-5 cron preview.
- `GET/POST /api/workflows/blueprints` — List and instantiate production automation blueprints.
- `GET /api/workflows/calendar.ics` — Export enabled workflow cron schedules as `.ics`.
- `GET/POST /api/admin/db` — Database diagnostics, SQL schema export (`?format=sql`), migration runner, and JSON-to-Postgres sync.
- `GET/POST/PATCH/DELETE /api/admin/team` — Multi-operator RBAC management.
- `GET/POST /api/admin/diagnostics` — Memory/logs snapshot, cron inspector, rate-limit policies, and DLQ triage.
- `GET/POST/DELETE /api/admin/secrets` — Encrypted workflow secrets vault.
- `GET/POST /api/admin/flags` — Progressive feature flags.
- `GET /api/admin/usage` — Multi-tenant quota & metering report.
- `POST /api/admin/compliance` — GDPR/DSAR portable subject bundle export.
- `GET /api/admin/env` — Deployment environment doctor.

# Architecture Overview

Nightshift + TapReview + FlowForge runs as a single Next.js 16 (App Router) TypeScript application backed by atomic JSON file stores (`./data/`) with optional synchronization to Neon Serverless PostgreSQL (`DATABASE_URL`).

## Product Surfaces

```text
/                         TapReview landing & customer onboarding
/r/[slug]                 Public TapReview rating funnel & Google review handoff
/dashboard/*              TapReview locations, fleet analytics, campaigns, print & CSV import
/nightshift               Nightshift autonomous company builder landing & dashboards
/c/[slug]                 Provisioned company public site, waitlist, checkout, login
/c/[slug]/app/*           Provisioned company live app (entities, CRM, webhooks, audit, billing, forms, API docs)
/admin/*                  FlowForge owner console (database, team RBAC, diagnostics, secrets vault, flags, usage, compliance)
/workflows/*              Automation workflow editor, blueprints gallery, simulator, and run logs
```

## Core Library Layout (`src/lib/`)

| Directory | Responsibility |
| --- | --- |
| `src/lib/platform/` | Schema validation, AES-256-GCM/HMAC crypto, sliding-window rate limiter, structured logs, Prometheus `/api/metrics`, CSV sanitization, SSRF-safe HTTP client, query engine, FSMs, LRU cache, GDPR DSAR |
| `src/lib/db/` | Parameterized SQL builder, 6 checksum-tracked DDL migrations, Neon HTTP `/sql` driver, repository mappers, JSON-to-Postgres parity sync |
| `src/lib/nightshift/` | 9-agent orchestrator, vertical playbooks, quality rubrics, guardrails, BM25 knowledge search, unit-economics & cap-table models, SEO auditor, provisioned company runtime (`webhooks`, `crm`, `audit`, `billing-portal`, `forms`, `api-keys`) |
| `src/lib/engine/` | FlowForge workflow store, executor, cron scheduler, safe expression engine, 5-field cron parser, DAG wave analyzer, dry-run simulator, DLQ, connectors, secrets vault, workflow versioning |
| `src/lib/reviews/` | TapReview accounts/locations/events, Wilson lower-bound fleet ranking, 7d vs 30d anomaly detection, automated feedback triage & SLA routing, A/B z-test campaigns, bulk CSV importer, SVG badges |

## Persistence & Concurrency Model

- **Atomic JSON Stores (`src/lib/json-db.ts`):** Reads are cached on `globalThis` across HMR reloads; mutations serialize through per-store promise queues and write via `*.tmp` + atomic `rename`.
- **Cooperative Locks (`src/lib/platform/scheduler-lock.ts`):** Lease-based locks prevent overlapping background cycles.
- **Neon PostgreSQL (`src/lib/db/driver.ts`):** Uses Neon's serverless HTTP `/sql` endpoint with parameterized queries (`$1, $2...`) and `Neon-Connection-String` headers, requiring zero native binary bindings.

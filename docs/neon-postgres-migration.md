# Neon PostgreSQL Migration Guide

Nightshift runs out of the box on local JSON stores (`./data/*.json`) and ships with full PostgreSQL DDL migrations and a Neon serverless HTTP SQL client (`src/lib/db/`).

## Schema Migrations (`src/lib/db/migrations.ts`)

| Version | Migration ID | Tables Created |
| --- | --- | --- |
| 1 | `001_tapreview_core` | `schema_migrations`, `users`, `sessions`, `locations`, `review_events`, `review_feedback` |
| 2 | `002_flowforge_automation` | `workflows`, `workflow_runs` |
| 3 | `003_nightshift_companies` | `nightshift_accounts`, `companies`, `company_leads`, `company_tasks`, `company_docs`, `company_ledger` |
| 4 | `004_nightshift_products` | `company_products`, `product_records`, `product_orders` |
| 5 | `005_runtime_webhooks_audit` | `company_webhooks`, `webhook_deliveries`, `company_api_keys`, `audit_log` |
| 6 | `006_analytics_telemetry` | `agent_telemetry`, `review_campaigns` |

## Connecting to Neon

1. Set `DATABASE_URL` in `.env.local` (or pull via `neon env pull` after `neon link --project-id twilight-sound-38715461 --branch production -y`).
2. Open `/admin/database` (or call `POST /api/admin/db` with `{"action":"migrate"}`).
3. Click **Apply migrations** to run all pending checksum-verified DDL statements.
4. Click **Sync JSON → Neon** (`{"action":"sync"}`) to idempotently upsert existing local JSON data into PostgreSQL and verify table row parity.
5. Download the full SQL script anytime from `/api/admin/db?format=sql`.

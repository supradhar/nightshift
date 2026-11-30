# Changelog

All notable changes to Nightshift + TapReview + FlowForge are documented in this file.

## [0.2.0] - 2026-11-30

### Added
- **Platform Core (`src/lib/platform/`):** Zero-dependency schema validator (`validation.ts`), AES-256-GCM & HMAC-SHA256 crypto (`crypto.ts`), sliding-window rate limiter (`rate-limit.ts`), structured logger & Prometheus `/api/metrics` (`observability.ts`), RFC-4180 CSV parser/serializer (`csv.ts`), SSRF-safe `safeFetch` + circuit breaker (`http.ts`), query/aggregation engine (`query-engine.ts`), usage metering (`usage-metering.ts`), notification center (`notifications.ts`), safe Markdown-to-HTML compiler (`markdown-report.ts`), FSM engine (`state-machine.ts`), LRU/TTL cache (`cache.ts`), line diff (`diff.ts`), GDPR DSAR exporter (`gdpr.ts`), and env doctor (`env-doctor.ts`).
- **PostgreSQL / Neon Layer (`src/lib/db/`):** Parameterized SQL query builder (`sql-builder.ts`), 6 checksum-tracked DDL migrations (`migrations.ts`), Neon serverless HTTP SQL driver (`driver.ts`), JSON-to-Postgres sync & table parity diagnostics (`sync.ts`), and `/admin/database` UI console.
- **Nightshift Intelligence & Runtime (`src/lib/nightshift/`):** 10 industry vertical blueprints, automated deliverable rubric evaluator, prompt-injection & secret guardrails, context budgeter, telemetry & credit runway forecaster, BM25 full-text search & chunker, unit economics + cap-table modeling, landing SEO auditor, ICE growth experiments, agent sandbox & persona simulator, plus `/c/[slug]/app/{webhooks,crm,audit,billing,forms,api-docs}` runtime portals.
- **FlowForge Advanced Engine (`src/lib/engine/advanced/`):** Recursive-descent safe expression engine, 5-field cron parser & next-run predictor, DAG dependency analyzer, 7 outbound connectors, dry-run workflow simulator, dead-letter queue, AES-256-GCM secrets vault, workflow versioning, 8 automation blueprints, and admin RBAC/diagnostics/flags/usage consoles.
- **TapReview Analytics & Enterprise (`src/lib/reviews/`):** Wilson lower-bound fleet ranking, 7-day vs 30-day rating anomaly detection, automated feedback triage & SLA routing rules, A/B tagline significance calculator, bulk CSV location importer, printable poster & SMS segment studio, and SVG reputation badges (`/api/r/[slug]/badge`).
- **Testing, CI & Docs:** Native Node 24 test suites (`tests/*.test.ts`), GitHub Actions CI/Release/Audit workflows, issue & PR templates, and full technical documentation in `docs/`.

## [0.1.0] - 2026-11-27

### Initial Release
- TapReview QR & rating funnel, Nightshift 9-agent company builder, and FlowForge workflow automation engine.

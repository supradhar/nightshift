# Contributing to Nightshift + TapReview + FlowForge

Thank you for contributing! This repository combines three tightly integrated products in a single Next.js 16 (App Router) TypeScript codebase.

## Prerequisites

- **Node.js:** `20+` (CI runs Node `24`)
- **pnpm:** `10.x` (`corepack enable`)

## Local Setup

```bash
cp .env.example .env.local
pnpm install
pnpm dev
```

The app runs on `http://localhost:4820` in zero-config mode (local JSON persistence under `./data`, draft mode for AI agents, and outbox/mock email delivery).

## Quality Gates

Before opening a pull request, verify all four checks pass cleanly:

```bash
pnpm run typecheck
pnpm run lint
pnpm test
pnpm run build
```

## Coding Conventions

1. **Validation & Security:** Use `v` from `src/lib/platform/validation.ts` for API payload parsing, `safeFetch` from `src/lib/platform/http.ts` for outbound requests, and `serializeCsv` from `src/lib/platform/csv.ts` for CSV exports.
2. **Database Changes:** Any schema additions in `src/lib/db/migrations.ts` must append a new numbered migration (`007_...`) rather than mutating previously applied migrations so checksums stay stable.
3. **Next.js 16 App Router:** Remember `params` and `searchParams` are `Promise` values in dynamic pages and route handlers.
4. **Tests:** Place unit and integration tests in `tests/*.test.ts` using `node:test` and `node:assert/strict`. Never write test fixtures into `./data`; use `os.tmpdir()` with `FLOWFORGE_DATA_DIR`.

## Pull Request Workflow

1. Fork or branch from `main` (`feat/...`, `fix/...`, `docs/...`).
2. Keep PRs focused on a single subsystem where practical.
3. Fill out `.github/PULL_REQUEST_TEMPLATE.md` and confirm CI checks pass.

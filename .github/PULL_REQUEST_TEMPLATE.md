## Summary

<!-- Explain what this PR changes and why. Link any related issues (`Closes #123`). -->

## Subsystem Checklist

- [ ] Nightshift (`/nightshift`, agents, intelligence, or runtime apps)
- [ ] TapReview (`/`, `/r/[slug]`, `/dashboard`)
- [ ] FlowForge (`/admin`, `/workflows`)
- [ ] Database / Neon migrations (`src/lib/db/`)
- [ ] Tests / CI / Docs

## Verification

- [ ] `pnpm run typecheck` passed
- [ ] `pnpm run lint` passed
- [ ] `pnpm test` passed
- [ ] `pnpm run build` passed

## Security & Compliance Check

- [ ] No secrets or `.env.local` values committed
- [ ] Outbound URLs use `safeFetch` / `validateOutboundUrl` (SSRF protected)
- [ ] CSV exports use `serializeCsv` (formula-injection protected)
- [ ] Schema migrations are idempotent (`IF NOT EXISTS`)

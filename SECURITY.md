# Security Policy

## Supported Versions

Only the latest commit on `main` and tagged releases receive security fixes.

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities. Report issues privately via GitHub Security Advisories or direct maintainer contact with:

- Affected route, library module, or configuration surface
- Reproduction steps or proof-of-concept request payload
- Potential impact (data exposure, SSRF, XSS, privilege escalation, etc.)

## Built-in Security Controls

- **Envelope Encryption:** `src/lib/platform/crypto.ts` encrypts stored vault secrets (`src/lib/engine/advanced/secrets-vault.ts`) with AES-256-GCM and HKDF-SHA256. Set `NIGHTSHIFT_ENCRYPTION_KEY` in production.
- **SSRF Protection:** `src/lib/platform/http.ts` blocks outbound HTTP calls from webhooks and workflow steps to loopback, link-local (`169.254.0.0/16`), and RFC-1918 private networks.
- **Signed Webhooks:** Outbound company webhooks use `X-Nightshift-Signature` (`t=<unix>,v1=<hmac-sha256>`) verified with constant-time digest comparisons and a 300-second replay window.
- **Audit Integrity:** `src/lib/nightshift/runtime/audit.ts` maintains SHA-256 hash-chained activity logs verifiable via `/api/c/[slug]/audit`.
- **CSV Formula Neutralization:** `src/lib/platform/csv.ts` escapes leading `=`, `+`, `-`, `@`, `\t`, and `\r` characters to prevent spreadsheet formula injection.
- **Admin Guard:** Set `ADMIN_PASSWORD` before exposing `/admin`, `/workflows`, `/runs`, or `/api/admin/*` to the public internet.

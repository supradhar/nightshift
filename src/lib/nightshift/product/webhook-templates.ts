/**
 * Ready-to-copy integration snippets (curl, TypeScript, Make/n8n JSON)
 * for Nightshift company runtime endpoints.
 */

export function buildCompanyIntegrationSnippets(slug: string, baseUrl = "http://localhost:4820") {
  const cleanBase = baseUrl.replace(/\/+$/, "");

  const curlCreateDeal = [
    `curl -X POST "${cleanBase}/api/c/${slug}/crm" \\`,
    `  -H "Authorization: Bearer ns_live_YOUR_API_KEY" \\`,
    `  -H "Content-Type: application/json" \\`,
    `  -d '{"title":"Enterprise Pilot","contactName":"Taylor","contactEmail":"taylor@acme.com","valueUsd":1200}'`,
  ].join("\n");

  const tsVerifyWebhook = [
    'import crypto from "node:crypto";',
    "",
    "export function verifyNightshiftWebhook(rawBody: string, header: string, secret: string) {",
    '  const parts = Object.fromEntries(header.split(",").map((s) => s.split("=")));',
    '  const expected = crypto.createHmac("sha256", secret).update(`${parts.t}.${rawBody}`).digest("hex");',
    "  return parts.v1 === expected;",
    "}",
  ].join("\n");

  return {
    curlCreateDeal,
    tsVerifyWebhook,
    openApiUrl: `${cleanBase}/api/c/${slug}/openapi`,
    icsCalendarUrl: `${cleanBase}/api/c/${slug}/calendar.ics`,
  };
}

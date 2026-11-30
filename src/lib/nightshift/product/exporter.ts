import type { Company } from "@/lib/nightshift/types";
import type { CompanyProduct, SpecEntity } from "./types";

/**
 * Generates a self-contained, deployable Node + PostgreSQL source bundle
 * for any provisioned Nightshift company product.
 */

export interface BundleFile {
  path: string;
  content: string;
}

function sqlIdent(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase();
}

function sqlLiteral(val: string): string {
  return `'${val.replace(/'/g, "''")}'`;
}

export function renderEntitySchemaSql(entities: SpecEntity[]): string {
  const lines: string[] = [
    "-- Auto-generated PostgreSQL schema for standalone deployment",
    "CREATE TABLE IF NOT EXISTS waitlist (",
    "  id TEXT PRIMARY KEY,",
    "  email TEXT NOT NULL UNIQUE,",
    "  name TEXT NOT NULL DEFAULT '',",
    "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
    ");",
    "",
  ];

  for (const ent of entities) {
    const table = sqlIdent(ent.key);
    lines.push(`CREATE TABLE IF NOT EXISTS ${table} (`);
    lines.push("  id TEXT PRIMARY KEY,");
    for (const f of ent.fields) {
      const col = sqlIdent(f.key);
      const nullable = f.required ? " NOT NULL" : "";
      lines.push(`  ${col} TEXT${nullable} DEFAULT '',`);
    }
    lines.push("  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),");
    lines.push("  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()");
    lines.push(");");
    lines.push("");
  }
  return lines.join("\n");
}

export function renderProductSeedSql(product: CompanyProduct): string {
  const entities = product.spec?.entities ?? [];
  const lines: string[] = ["-- Seed data exported from Nightshift workspace", ""];

  for (const ent of entities) {
    const table = sqlIdent(ent.key);
    const rows = product.tables[ent.key] ?? [];
    for (const row of rows) {
      const cols = ["id", ...ent.fields.map((f) => sqlIdent(f.key))];
      const vals = [sqlLiteral(row.id), ...ent.fields.map((f) => sqlLiteral(row.fields[f.key] ?? ""))];
      lines.push(
        `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${vals.join(", ")}) ON CONFLICT (id) DO NOTHING;`,
      );
    }
  }
  return `${lines.join("\n")}\n`;
}

export function generateProductBundleFiles(
  company: Company,
  product: CompanyProduct,
): BundleFile[] {
  const entities = product.spec?.entities ?? [];
  const schemaSql = renderEntitySchemaSql(entities);
  const seedSql = renderProductSeedSql(product);

  const packageJson = JSON.stringify(
    {
      name: company.slug,
      version: "0.1.0",
      private: true,
      type: "module",
      scripts: {
        start: "node src/server.mjs",
      },
      engines: {
        node: ">=20.0.0",
      },
    },
    null,
    2,
  );

  const dockerfile = [
    "FROM node:22-alpine",
    "WORKDIR /app",
    "COPY package.json ./",
    "COPY src ./src",
    "COPY public ./public",
    "COPY schema.sql seed.sql ./",
    "EXPOSE 3000",
    'CMD ["node", "src/server.mjs"]',
    "",
  ].join("\n");

  const renderYaml = [
    "services:",
    "  - type: web",
    `    name: ${company.slug}`,
    "    runtime: docker",
    "    plan: free",
    "    healthCheckPath: /health",
    "    envVars:",
    "      - key: PORT",
    "        value: 3000",
    "      - key: DATABASE_URL",
    "        sync: false",
    "",
  ].join("\n");

  const envExample = [
    "PORT=3000",
    "DATABASE_URL=postgres://user:password@ep-example.us-east-2.aws.neon.tech/neondb?sslmode=require",
    "",
  ].join("\n");

  const serverMjs = [
    'import http from "node:http";',
    'import fs from "node:fs";',
    'import path from "node:path";',
    "",
    "const PORT = Number(process.env.PORT || 3000);",
    'const PUBLIC_HTML = fs.readFileSync(path.join(process.cwd(), "public", "index.html"), "utf8");',
    "",
    "const server = http.createServer((req, res) => {",
    '  if (req.url === "/health") {',
    '    res.writeHead(200, { "Content-Type": "application/json" });',
    `    res.end(JSON.stringify({ ok: true, service: ${JSON.stringify(company.slug)} }));`,
    "    return;",
    "  }",
    '  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });',
    "  res.end(PUBLIC_HTML);",
    "});",
    "",
    "server.listen(PORT, () => {",
    `  console.log("${company.slug} listening on port " + PORT);`,
    "});",
    "",
  ].join("\n");

  const readme = [
    `# ${company.name}`,
    "",
    product.spec?.oneLiner || company.idea,
    "",
    "## Quick start",
    "",
    "```bash",
    "node src/server.mjs",
    "```",
    "",
    "## Database setup (Neon / PostgreSQL)",
    "",
    "```bash",
    'psql "$DATABASE_URL" -f schema.sql',
    'psql "$DATABASE_URL" -f seed.sql',
    "```",
    "",
  ].join("\n");

  const fallbackHtml =
    company.websiteHtml ||
    `<!doctype html><html><head><meta charset="utf-8"><title>${company.name}</title></head><body><h1>${company.name}</h1><p>${company.idea}</p></body></html>`;

  return [
    { path: "package.json", content: packageJson },
    { path: "schema.sql", content: schemaSql },
    { path: "seed.sql", content: seedSql },
    { path: "Dockerfile", content: dockerfile },
    { path: "render.yaml", content: renderYaml },
    { path: ".env.example", content: envExample },
    { path: "README.md", content: readme },
    { path: "src/server.mjs", content: serverMjs },
    { path: "public/index.html", content: fallbackHtml },
  ];
}

import JSZip from "jszip";
import { promises as fs } from "node:fs";
import path from "node:path";
import { mailDeliveryMode } from "@/lib/nightshift/deliver";
import { stripeSecretConfigured } from "@/lib/nightshift/billing";
import { landingPageHtml } from "@/lib/nightshift/agents";
import type { Company } from "@/lib/nightshift/types";
import { wireLandingHtml } from "./html";
import { appDir, productStore } from "./store";
import { inferMonthlyPriceCents } from "./pricing";
import { seedWorkIfEmpty } from "./work";
import { ensureProductSpec } from "./spec";
import { ensureBrand, inferBrand, applyBrandToHtml } from "./brand";
import { ensureBuildPlan } from "./plan";
import type { CompanyProduct, StackHealth, StackResource } from "./types";

export async function ensureProvisioned(company: Company): Promise<CompanyProduct> {
  const product = await productStore.ensure(company);
  await syncPlanFromCopy(company);
  await ensureBrand(company);
  await ensureProductSpec(company);
  await ensureBuildPlan(company);
  await seedWorkIfEmpty(company);
  const existing = await productStore.readLanding(company.slug);
  if (!existing || !existing.includes("data-nightshift-product") || !existing.includes(`/c/${company.slug}/app`)) {
    const brand = (await productStore.get(company.slug))?.brand ?? inferBrand(company);
    const source = applyBrandToHtml(existing || company.websiteHtml || landingPageHtml(company), brand);
    await publishLanding(company, source, company.websiteStatus !== "live");
  }
  const fresh = (await productStore.get(company.slug)) ?? product;
  await writeRepoSidecars(company, fresh);
  return (await productStore.get(company.slug)) ?? product;
}

async function syncPlanFromCopy(company: Company, extra?: string) {
  const inferred = inferMonthlyPriceCents(company.idea, company.description, company.targetCustomer, extra ?? "");
  if (!inferred) return;
  await productStore.update(company.slug, (p) => {
    if (p.plan.priceCents === inferred) return;
    p.plan.priceCents = inferred;
  });
}

export async function publishLanding(company: Company, html: string, underConstruction: boolean) {
  const brand = (await productStore.get(company.slug))?.brand ?? inferBrand(company);
  const wired = wireLandingHtml(applyBrandToHtml(html, brand), {
    slug: company.slug,
    companyName: company.name,
    underConstruction,
    brand,
  });
  await productStore.writeLanding(company.slug, wired);
  const inferred = inferMonthlyPriceCents(company.idea, company.description, wired);
  if (inferred) {
    await productStore.update(company.slug, (p) => {
      p.plan.priceCents = inferred;
    });
  }
  const product = await productStore.ensure(company);
  await writeRepoSidecars(company, product);
  return wired;
}

export function stackHealth(company: Company, product: CompanyProduct, landingHtml?: string): StackHealth {
  const html = landingHtml ?? company.websiteHtml ?? "";
  const paidCents = product.orders
    .filter((o) => o.status === "paid" || o.status === "mock_paid")
    .reduce((s, o) => s + o.amountCents, 0);
  const reasons: string[] = [];
  if (!product.provisionedAt) reasons.push("database not provisioned");
  if (!html.includes("data-nightshift-product") && !html.includes("/api/c/")) {
    reasons.push("landing is missing waitlist wiring");
  }
  if (!product.spec?.entities?.length) reasons.push("product spec not designed");
  return {
    ok: reasons.length === 0 && Boolean(product.provisionedAt),
    reason: reasons[0],
    waitlist: product.waitlist.length,
    customers: product.customers.length,
    orders: product.orders.length,
    paidCents,
    siteBytes: html.length,
  };
}

export async function recordHealth(slug: string, health: StackHealth) {
  await productStore.update(slug, (p) => {
    p.lastHealthAt = new Date().toISOString();
    p.lastHealthOk = health.ok;
  });
}

export function stackResources(
  company: Company,
  product: CompanyProduct,
  mail: ReturnType<typeof mailDeliveryMode>,
): StackResource[] {
  const site = `/c/${company.slug}`;
  const paymentsLive = stripeSecretConfigured();
  return [
    {
      key: "hosting",
      name: "Hosting",
      provider: "This Nightshift server",
      status: "live",
      detail: `Public site ${site} and working product ${site}/app — hosted on this server, not locked to someone else’s account.`,
      href: site,
    },
    {
      key: "database",
      name: "Database",
      provider: "Per-company JSON (exportable SQL)",
      status: "live",
      detail: `${product.waitlist.length} waitlist · ${product.customers.length} customers · ${product.orders.length} orders · ${
        product.spec?.entities.map((e) => `${product.tables[e.key]?.length ?? 0} ${e.plural}`).join(" · ") || "no tables"
      }. Schema in data/apps/${company.slug}/schema.sql.`,
    },
    {
      key: "repository",
      name: "Source",
      provider: product.githubRepo ? "GitHub" : "Generated repo ZIP",
      status: product.githubRepo ? "live" : "ready",
      detail: product.githubRepo
        ? `Published to ${product.githubRepo}. Landing, schema, generated screens (src/screens) and RESEARCH.md.`
        : "Landing HTML, schema, seed, spec, brand, Dockerfile, render.yaml and generated screens. Download any time. Set GITHUB_TOKEN and NIGHTSHIFT_GITHUB_PUSH=true to publish a private repo.",
      href: product.githubRepo || `/api/c/${company.slug}/export`,
    },
    {
      key: "email",
      name: "Email identity",
      provider: mail === "resend" ? "Resend" : mail === "smtp" ? "SMTP" : "Outbox",
      status: mail === "outbox" ? "needs_you" : "live",
      detail:
        mail === "outbox"
          ? "Waitlist welcomes and outreach land in Sent until you connect Resend (free Postmark equivalent) or Gmail SMTP in Settings."
          : `Outbound uses your ${mail} connection, from the company name. Inbound still arrives in Workspace.`,
      href: `/nightshift/dashboard/${company.slug}/settings`,
    },
    {
      key: "payments",
      name: "Payments",
      provider: paymentsLive ? "Stripe Checkout" : "Mock checkout",
      status: paymentsLive ? "live" : "ready",
      detail: paymentsLive
        ? "Customer cards go to your Stripe account. Nightshift takes 0% of company revenue."
        : "Checkout records a paid order locally so you can test the loop. Add STRIPE_SECRET_KEY to take real cards.",
      href: `${site}/checkout`,
    },
    {
      key: "auth",
      name: "Customer accounts",
      provider: "Built-in module",
      status: "live",
      detail: "Customer sign-in at /login. Waitlist and checkout create accounts in the company database.",
      href: `${site}/login`,
    },
    {
      key: "admin",
      name: "Admin portal",
      provider: "Built-in module",
      status: "live",
      detail: "Founder-only view of waitlist, customers and orders.",
      href: `${site}/admin`,
    },
  ];
}

function schemaSql(product?: CompanyProduct) {
  const extra = (product?.spec?.entities ?? [])
    .map((e) => {
      const cols = e.fields.map((f) => `  ${f.key} TEXT`).join(",\n");
      return `CREATE TABLE IF NOT EXISTS ${e.key} (
  id TEXT PRIMARY KEY,
${cols},
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);`;
    })
    .join("\n");
  return `-- Company product schema (load into Postgres / Neon / SQLite)
CREATE TABLE IF NOT EXISTS waitlist (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT,
  source TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  password_hash TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  name TEXT,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL,
  status TEXT NOT NULL,
  stripe_session_id TEXT,
  created_at TEXT NOT NULL,
  paid_at TEXT
);
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS build_tasks (
  id TEXT PRIMARY KEY,
  area TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  done_at TEXT
);
${extra}
`;
}

function readme(company: Company, product: CompanyProduct) {
  const spec = product.spec;
  return `# ${company.name}

Generated by Nightshift from the idea, then kept under a build plan that never empties.

## Idea

${company.idea}

## Product

${spec?.productTitle ?? company.name} — ${spec?.oneLiner ?? ""}

- Marketing site: \`/c/${company.slug}\`
- Working product: \`/c/${company.slug}/app\`
- Print sheet: \`/c/${company.slug}/app/sheet\`
- Customer login: \`/c/${company.slug}/login\`
- Checkout: \`/c/${company.slug}/checkout\`
- Schema: \`schema.sql\` (SQLite / Postgres / Neon)
- Seed: \`seed.sql\`
- Spec: \`spec.json\`
- Brand: \`brand.json\`
- Generated screens: \`src/screens/\`
- Research citations: \`RESEARCH.md\`
- Deploy: \`Dockerfile\`, \`render.yaml\`
- Data: \`product.json\`

## Custom screens

${(product.screens ?? []).map((s) => `- **${s.title}** (\`/c/${company.slug}/app/x/${s.key}\`): ${s.why}`).join("\n") || "- (none yet — Engineer writes them from research)"}

## Data model

${(spec?.entities ?? []).map((e) => `- **${e.plural}**: ${e.fields.map((f) => f.key).join(", ")}`).join("\n") || "- (spec pending)"}

## Brand

${product.brand ? `Primary ${product.brand.primary}, ink ${product.brand.ink}, paper ${product.brand.paper}, ${product.brand.font}` : "Pending"}

## Plan

${product.plan.name}: $${(product.plan.priceCents / 100).toFixed(2)} / ${product.plan.interval}

Nightshift does not take a cut of this company’s revenue.
`;
}

function sqlLit(v: string) {
  return `'${v.replace(/'/g, "''")}'`;
}

function seedSql(product: CompanyProduct) {
  const lines = ["-- Seed data for the company product (SQLite / Postgres)"];
  for (const [table, rows] of Object.entries(product.tables ?? {})) {
    for (const row of rows) {
      const keys = ["id", ...Object.keys(row.fields), "created_at", "updated_at"];
      const vals = [row.id, ...Object.keys(row.fields).map((k) => row.fields[k] ?? ""), row.createdAt, row.updatedAt].map(sqlLit);
      lines.push(`INSERT INTO ${table} (${keys.join(", ")}) VALUES (${vals.join(", ")});`);
    }
  }
  for (const w of product.waitlist) {
    lines.push(
      `INSERT INTO waitlist (id, email, name, source, created_at) VALUES (${[w.id, w.email, w.name, w.source, w.createdAt].map(sqlLit).join(", ")});`,
    );
  }
  return `${lines.join("\n")}\n`;
}

export async function writeCompanyRepo(company: Company, product: CompanyProduct) {
  await writeRepoSidecars(company, product);
}

async function writeRepoSidecars(company: Company, product: CompanyProduct) {
  const dir = appDir(company.slug);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, "schema.sql"), schemaSql(product), "utf8");
  await fs.writeFile(path.join(dir, "seed.sql"), seedSql(product), "utf8");
  await fs.writeFile(path.join(dir, "spec.json"), JSON.stringify(product.spec ?? null, null, 2), "utf8");
  await fs.writeFile(path.join(dir, "brand.json"), JSON.stringify(product.brand ?? null, null, 2), "utf8");
  await fs.writeFile(path.join(dir, "README.md"), readme(company, product), "utf8");
  await fs.writeFile(
    path.join(dir, "RESEARCH.md"),
    `# Research sources for ${company.name}\n\n${(product.researchSources ?? [])
      .map((s) => `- [${s.title}](${s.url})\n  ${s.snippet}\n`)
      .join("\n") || "_No live fetch yet._"}\n`,
    "utf8",
  );
  await fs.writeFile(
    path.join(dir, "Dockerfile"),
    `FROM nginx:alpine
COPY landing.html /usr/share/nginx/html/index.html
COPY src /usr/share/nginx/html/src
EXPOSE 80
`,
    "utf8",
  );
  await fs.writeFile(
    path.join(dir, "render.yaml"),
    `services:
  - type: web
    name: ${company.slug}
    runtime: docker
    plan: free
    dockerfilePath: ./Dockerfile
`,
    "utf8",
  );
  await fs.writeFile(
    path.join(dir, "env.example"),
    `# Optional. Nightshift works without these.
STRIPE_SECRET_KEY=
PUBLIC_URL=
RESEND_API_KEY=
GITHUB_TOKEN=
NIGHTSHIFT_GITHUB_PUSH=
NEON_DATABASE_URL=
`,
    "utf8",
  );
  const { writeScreenFiles } = await import("./custom");
  await writeScreenFiles(company, product);
  if (process.env.NIGHTSHIFT_GITHUB_PUSH === "true" && process.env.GITHUB_TOKEN) {
    const { pushCompanyToGithub } = await import("./github");
    const gh = await pushCompanyToGithub(company, product);
    if (gh.url) {
      await productStore.update(company.slug, (p) => {
        p.githubRepo = gh.url;
      });
    }
  }
}

export async function exportProductZip(company: Company, product: CompanyProduct): Promise<Buffer> {
  await writeRepoSidecars(company, product);
  const zip = new JSZip();
  const dir = appDir(company.slug);
  async function addDir(current: string, rel: string) {
    const entries = await fs.readdir(current, { withFileTypes: true });
    for (const e of entries) {
      if (e.name.endsWith(".tmp")) continue;
      const next = path.join(current, e.name);
      const nextRel = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) await addDir(next, nextRel);
      else if (e.name === "product.json") {
        zip.file(
          nextRel,
          JSON.stringify(
            {
              slug: product.slug,
              plan: product.plan,
              spec: product.spec,
              brand: product.brand,
              tables: product.tables,
              waitlist: product.waitlist,
              customers: product.customers.map((c) => ({ id: c.id, email: c.email, name: c.name, createdAt: c.createdAt })),
              orders: product.orders,
              screens: product.screens,
              researchSources: product.researchSources,
              buildTasks: product.buildTasks,
              exportedAt: new Date().toISOString(),
            },
            null,
            2,
          ),
        );
      } else zip.file(nextRel, await fs.readFile(next));
    }
  }
  await addDir(dir, "");
  const buf = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  return Buffer.from(buf);
}

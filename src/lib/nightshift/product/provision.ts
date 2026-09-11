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
import type { CompanyProduct, StackHealth, StackResource } from "./types";

export async function ensureProvisioned(company: Company): Promise<CompanyProduct> {
  const product = await productStore.ensure(company);
  await syncPlanFromCopy(company);
  const existing = await productStore.readLanding(company.slug);
  if (!existing || !existing.includes("data-nightshift-product") || !existing.includes(`/c/${company.slug}/app`)) {
    const source = existing || company.websiteHtml || landingPageHtml(company);
    await publishLanding(company, source, company.websiteStatus !== "live");
  }
  await writeRepoSidecars(company, product);
  await seedWorkIfEmpty(company);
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
  const wired = wireLandingHtml(html, {
    slug: company.slug,
    companyName: company.name,
    underConstruction,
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
      detail: `${product.waitlist.length} waitlist · ${product.customers.length} customers · ${product.orders.length} orders · ${product.workItems.length} jobs. One file under data/apps/${company.slug}/.`,
    },
    {
      key: "repository",
      name: "Source",
      provider: "Generated repo ZIP",
      status: "ready",
      detail: "Landing HTML, schema, env template and README. Download any time — you are not locked into Nightshift.",
      href: `/api/c/${company.slug}/export`,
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
      detail: "Waitlist + checkout create customers in the company database. Agents do not invent their own auth.",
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

function schemaSql() {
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
CREATE TABLE IF NOT EXISTS work_items (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  detail TEXT,
  status TEXT NOT NULL,
  label TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`;
}

function readme(company: Company, product: CompanyProduct) {
  return `# ${company.name}

Generated by Nightshift when this company was provisioned.

## What this is

A real product, not a mock landing page:

- Public site: \`/c/${company.slug}\`
- Working product: \`/c/${company.slug}/app\`
- Waitlist, checkout, jobs and customer records in \`product.json\`
- Schema in \`schema.sql\` (compatible with SQLite, Postgres and Neon)

## Idea

${company.idea}

## Plan

${product.plan.name}: $${(product.plan.priceCents / 100).toFixed(2)} / ${product.plan.interval}

## Run it elsewhere

1. Host \`landing.html\` on any static host, **or** keep using the Nightshift URLs.
2. Point the waitlist form at your own API, or import \`schema.sql\` + \`product.json\` into Neon/Postgres.
3. Put Stripe keys in \`.env\` using \`env.example\`.

Nightshift does not take a cut of this company’s revenue.
`;
}

async function writeRepoSidecars(company: Company, product: CompanyProduct) {
  const dir = appDir(company.slug);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, "schema.sql"), schemaSql(), "utf8");
  await fs.writeFile(path.join(dir, "README.md"), readme(company, product), "utf8");
  await fs.writeFile(
    path.join(dir, "env.example"),
    `# Optional. Nightshift works without these.
STRIPE_SECRET_KEY=
PUBLIC_URL=
RESEND_API_KEY=
`,
    "utf8",
  );
}

export async function exportProductZip(company: Company, product: CompanyProduct): Promise<Buffer> {
  const zip = new JSZip();
  const landing = (await productStore.readLanding(company.slug)) || company.websiteHtml || "";
  zip.file("README.md", readme(company, product));
  zip.file("schema.sql", schemaSql());
  zip.file("env.example", "STRIPE_SECRET_KEY=\nPUBLIC_URL=\nRESEND_API_KEY=\n");
  zip.file("landing.html", landing);
  zip.file(
    "product.json",
    JSON.stringify(
      {
        slug: product.slug,
        plan: product.plan,
        waitlist: product.waitlist,
        customers: product.customers,
        orders: product.orders,
        workItems: product.workItems,
        exportedAt: new Date().toISOString(),
      },
      null,
      2,
    ),
  );
  const buf = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  return Buffer.from(buf);
}

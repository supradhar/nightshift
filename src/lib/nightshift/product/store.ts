import { promises as fs } from "node:fs";
import path from "node:path";
import { dataDir } from "@/lib/json-db";
import { newId } from "@/lib/nightshift/ids";
import type { Company } from "@/lib/nightshift/types";
import type { CompanyProduct, ProductCustomer, ProductOrder, WaitlistSignup } from "./types";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function now() {
  return new Date().toISOString();
}

export function appDir(slug: string) {
  return path.join(dataDir(), "apps", slug);
}

function productFile(slug: string) {
  return path.join(appDir(slug), "product.json");
}

function landingFile(slug: string) {
  return path.join(appDir(slug), "landing.html");
}

function emptyProduct(company: Pick<Company, "id" | "slug" | "name">): CompanyProduct {
  return {
    companyId: company.id,
    slug: company.slug,
    provisionedAt: now(),
    plan: { name: "Monthly", priceCents: 2900, interval: "month" },
    waitlist: [],
    customers: [],
    orders: [],
    workItems: [],
    tables: {},
    sessions: [],
    buildTasks: [],
    features: [],
    chats: [],
    assistants: [],
    knowledge: [],
    screens: [],
    researchSources: [],
    events: [],
  };
}

function hydrate(p: CompanyProduct): CompanyProduct {
  p.plan ??= { name: "Monthly", priceCents: 2900, interval: "month" };
  p.waitlist ??= [];
  p.customers ??= [];
  p.orders ??= [];
  p.workItems ??= [];
  p.tables ??= {};
  p.sessions ??= [];
  p.buildTasks ??= [];
  p.features ??= [];
  p.chats ??= [];
  p.assistants ??= [];
  p.knowledge ??= [];
  p.screens ??= [];
  p.researchSources ??= [];
  p.events ??= [];
  return p;
}

const g = globalThis as unknown as {
  __nsProduct?: Map<string, { data?: CompanyProduct; update?: Promise<void>; write?: Promise<void> }>;
};
g.__nsProduct ??= new Map();

function slotFor(slug: string) {
  const map = g.__nsProduct!;
  if (!map.has(slug)) map.set(slug, {});
  return map.get(slug)!;
}

async function readRaw(slug: string): Promise<CompanyProduct | undefined> {
  const slot = slotFor(slug);
  if (slot.data) return hydrate(slot.data);
  try {
    const raw = await fs.readFile(productFile(slug), "utf8");
    slot.data = hydrate(JSON.parse(raw) as CompanyProduct);
    return slot.data;
  } catch {
    return undefined;
  }
}

async function writeRaw(slug: string) {
  const slot = slotFor(slug);
  const data = slot.data;
  if (!data) return;
  const prev = slot.write ?? Promise.resolve();
  const next = prev.then(async () => {
    await fs.mkdir(appDir(slug), { recursive: true });
    const file = productFile(slug);
    const tmp = `${file}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
    await fs.rename(tmp, file);
  });
  slot.write = next.catch(() => undefined);
  await next;
}

export const productStore = {
  async get(slug: string) {
    return readRaw(slug);
  },

  async ensure(company: Pick<Company, "id" | "slug" | "name">): Promise<CompanyProduct> {
    const existing = await readRaw(company.slug);
    if (existing) {
      if (existing.companyId !== company.id) {
        existing.companyId = company.id;
        await writeRaw(company.slug);
      }
      return existing;
    }
    const created = emptyProduct(company);
    slotFor(company.slug).data = created;
    await writeRaw(company.slug);
    return created;
  },

  async update<R>(slug: string, fn: (data: CompanyProduct) => R | Promise<R>): Promise<R> {
    const slot = slotFor(slug);
    const run = async () => {
      const data = (await readRaw(slug)) ?? emptyProduct({ id: "", slug, name: slug });
      slot.data = data;
      const result = await fn(data);
      if (data.events.length > 400) data.events = data.events.slice(0, 400);
      if (data.waitlist.length > 2000) data.waitlist = data.waitlist.slice(0, 2000);
      if (data.orders.length > 2000) data.orders = data.orders.slice(0, 2000);
      if (data.workItems.length > 500) data.workItems = data.workItems.slice(0, 500);
      for (const key of Object.keys(data.tables ?? {})) {
        if (data.tables[key].length > 500) data.tables[key] = data.tables[key].slice(0, 500);
      }
      if (data.sessions.length > 200) data.sessions = data.sessions.slice(0, 200);
      while (data.buildTasks.length > 120) {
        const doneAt = data.buildTasks.findIndex((t) => t.status === "done");
        if (doneAt < 0) break;
        data.buildTasks.splice(doneAt, 1);
      }
      if (data.chats.length > 400) data.chats = data.chats.slice(0, 400);
      if (data.assistants.length > 40) data.assistants = data.assistants.slice(0, 40);
      if (data.knowledge.length > 200) data.knowledge = data.knowledge.slice(0, 200);
      if (data.screens.length > 40) data.screens = data.screens.slice(0, 40);
      if (data.researchSources.length > 40) data.researchSources = data.researchSources.slice(0, 40);
      await writeRaw(slug);
      return result;
    };
    const next = (slot.update ?? Promise.resolve()).then(run, run);
    slot.update = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  },

  async writeLanding(slug: string, html: string) {
    await fs.mkdir(appDir(slug), { recursive: true });
    await fs.writeFile(landingFile(slug), html, "utf8");
  },

  async readLanding(slug: string): Promise<string | undefined> {
    try {
      return await fs.readFile(landingFile(slug), "utf8");
    } catch {
      return undefined;
    }
  },

  async remove(slug: string) {
    g.__nsProduct?.delete(slug);
    await fs.rm(appDir(slug), { recursive: true, force: true });
  },
};

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string) {
  return EMAIL_RE.test(email.trim());
}

export async function addWaitlist(slug: string, input: { email: string; name?: string; source?: string }): Promise<WaitlistSignup | { error: string }> {
  const email = normalizeEmail(input.email);
  if (!isValidEmail(email)) return { error: "Enter a valid email." };
  const name = (input.name ?? "").trim().slice(0, 80);
  return productStore.update(slug, (p) => {
    const existing = p.waitlist.find((w) => w.email === email);
    if (existing) return existing;
    const row: WaitlistSignup = {
      id: newId(),
      email,
      name,
      source: (input.source ?? "site").slice(0, 40),
      createdAt: now(),
    };
    p.waitlist.unshift(row);
    p.events.unshift({ id: newId(), kind: "waitlist", detail: `${email} joined the waitlist`, createdAt: now() });
    return row;
  });
}

export async function createPendingOrder(
  slug: string,
  input: { email: string; name?: string; amountCents: number },
): Promise<ProductOrder | { error: string }> {
  const email = normalizeEmail(input.email);
  if (!isValidEmail(email)) return { error: "Enter a valid email." };
  const name = (input.name ?? "").trim().slice(0, 80);
  return productStore.update(slug, (p) => {
    const order: ProductOrder = {
      id: newId(),
      email,
      name,
      amountCents: input.amountCents,
      currency: "usd",
      status: "pending",
      createdAt: now(),
    };
    p.orders.unshift(order);
    p.events.unshift({ id: newId(), kind: "checkout_started", detail: `${email} started checkout`, createdAt: now() });
    return order;
  });
}

export async function markOrderPaid(
  slug: string,
  orderId: string,
  status: "mock_paid" | "paid",
  stripeSessionId?: string,
): Promise<{ order: ProductOrder; customer: ProductCustomer; already: boolean } | undefined> {
  return productStore.update(slug, (p) => {
    const order = p.orders.find((o) => o.id === orderId);
    if (!order) return undefined;
    const already = order.status === "paid" || order.status === "mock_paid";
    if (!already) {
      order.status = status;
      order.paidAt = now();
      if (stripeSessionId) order.stripeSessionId = stripeSessionId;
      let customer = p.customers.find((c) => c.email === order.email);
      if (!customer) {
        customer = { id: newId(), email: order.email, name: order.name, createdAt: now() };
        p.customers.unshift(customer);
      }
      p.events.unshift({
        id: newId(),
        kind: "order_paid",
        detail: `${order.email} paid $${(order.amountCents / 100).toFixed(2)} (${status})`,
        createdAt: now(),
      });
      return { order, customer, already: false };
    }
    const customer = p.customers.find((c) => c.email === order.email) ?? {
      id: newId(),
      email: order.email,
      name: order.name,
      createdAt: now(),
    };
    return { order, customer, already: true };
  });
}

export async function findOrderByStripeSession(sessionId: string) {
  const dir = path.join(dataDir(), "apps");
  let slugs: string[] = [];
  try {
    slugs = await fs.readdir(dir);
  } catch {
    return undefined;
  }
  for (const slug of slugs) {
    const p = await readRaw(slug);
    const order = p?.orders.find((o) => o.stripeSessionId === sessionId);
    if (p && order) return { slug, product: p, order };
  }
  return undefined;
}

import { randomUUID } from "node:crypto";
import { createJsonDb } from "@/lib/json-db";
import { slugify } from "@/lib/reviews/store";
import { AGENT_KEYS, type AccountConnections, type AgentKey, type AgentTask, type Company, type CompanyDocument, type DocumentKind, type Subscription, type TierKey } from "./types";
import { TIER_BY_KEY } from "./tiers";

interface Shape {
  companies: Company[];
  documents: CompanyDocument[];
  tasks: AgentTask[];
  subscriptions: Subscription[];
  connections: AccountConnections[];
}

const db = createJsonDb<Shape>("nightshift.json", () => ({
  companies: [],
  documents: [],
  tasks: [],
  subscriptions: [],
  connections: [],
}));

const MAX_TASKS_PER_COMPANY = 400;
const MAX_DOCS_PER_COMPANY = 300;

function now() {
  return new Date().toISOString();
}

function monthStart(d = new Date()) {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

function defaultAgents(): Company["agents"] {
  return Object.fromEntries(AGENT_KEYS.map((k) => [k, { enabled: true }])) as Company["agents"];
}

function hydrateCompany(c: Company): Company {
  c.leads ??= [];
  c.inbox ??= [];
  c.ledger ??= [];
  c.sent ??= [];
  c.posts ??= [];
  c.campaigns ??= [];
  c.briefFiles ??= [];
  c.runCadence ??= "always";
  c.autoRun ??= true;
  return c;
}

export type NewCompany = Pick<
  Company,
  "userId" | "name" | "idea" | "description" | "targetCustomer" | "timezone" | "runHour" | "runCadence" | "autoRun" | "externalUrl"
>;

export const nightshift = {
  // ---- companies ----
  async listCompanies(userId: string) {
    const d = await db.read();
    return d.companies.filter((c) => c.userId === userId).map(hydrateCompany).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  },
  async allCompanies() {
    const d = await db.read();
    return d.companies.map(hydrateCompany);
  },
  async getCompany(id: string) {
    const d = await db.read();
    const c = d.companies.find((x) => x.id === id);
    return c ? hydrateCompany(c) : undefined;
  },
  async getCompanyBySlug(slug: string) {
    const d = await db.read();
    const c = d.companies.find((x) => x.slug === slug);
    return c ? hydrateCompany(c) : undefined;
  },
  async createCompany(input: NewCompany): Promise<Company> {
    return db.update((d) => {
      const base = slugify(input.name);
      let slug = `${base}-${Math.random().toString(36).slice(2, 8)}`;
      while (d.companies.some((c) => c.slug === slug)) slug = `${base}-${Math.random().toString(36).slice(2, 8)}`;
      const ts = now();
      const company: Company = {
        ...input,
        id: randomUUID(),
        slug,
        status: "planning",
        websiteStatus: input.externalUrl ? "live" : "not_started",
        agents: defaultAgents(),
        runCadence: input.runCadence ?? "always",
        autoRun: input.autoRun !== false,
        leads: [],
        inbox: [],
        ledger: [],
        sent: [],
        posts: [],
        campaigns: [],
        briefFiles: [],
        createdAt: ts,
        updatedAt: ts,
      };
      d.companies.push(company);
      return company;
    });
  },
  async updateCompany(id: string, patch: Partial<Omit<Company, "id" | "userId" | "slug" | "createdAt">>) {
    return db.update((d) => {
      const c = d.companies.find((x) => x.id === id);
      if (c) Object.assign(c, patch, { updatedAt: now() });
      return c;
    });
  },
  async mutateCompany(id: string, fn: (c: Company) => void) {
    return db.update((d) => {
      const c = d.companies.find((x) => x.id === id);
      if (c) {
        hydrateCompany(c);
        fn(c);
        c.updatedAt = now();
      }
      return c;
    });
  },
  async deleteCompany(id: string) {
    await db.update((d) => {
      d.companies = d.companies.filter((c) => c.id !== id);
      d.documents = d.documents.filter((x) => x.companyId !== id);
      d.tasks = d.tasks.filter((x) => x.companyId !== id);
    });
  },

  // ---- documents ----
  async listDocuments(companyId: string) {
    const d = await db.read();
    return d.documents.filter((x) => x.companyId === companyId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async getDocument(id: string) {
    const d = await db.read();
    return d.documents.find((x) => x.id === id);
  },
  async latestDocument(companyId: string, kind: DocumentKind) {
    const docs = await this.listDocuments(companyId);
    return docs.find((x) => x.kind === kind);
  },
  async addDocument(input: Omit<CompanyDocument, "id" | "createdAt">): Promise<CompanyDocument> {
    return db.update((d) => {
      const doc: CompanyDocument = { ...input, id: randomUUID(), createdAt: now() };
      d.documents.push(doc);
      const mine = d.documents.filter((x) => x.companyId === input.companyId);
      if (mine.length > MAX_DOCS_PER_COMPANY) {
        const drop = new Set(mine.slice(0, mine.length - MAX_DOCS_PER_COMPANY).map((x) => x.id));
        d.documents = d.documents.filter((x) => !drop.has(x.id));
      }
      return doc;
    });
  },

  // ---- tasks ----
  async listTasks(companyId: string, limit = 100) {
    const d = await db.read();
    return d.tasks
      .filter((x) => x.companyId === companyId)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
      .slice(0, limit);
  },
  async getTask(id: string) {
    const d = await db.read();
    return d.tasks.find((x) => x.id === id);
  },
  async hasRunningTask(companyId: string, agent?: AgentKey) {
    const d = await db.read();
    return d.tasks.some((x) => x.companyId === companyId && x.status === "running" && (!agent || x.agent === agent));
  },
  async startTask(input: Pick<AgentTask, "companyId" | "agent" | "title" | "trigger" | "credits">): Promise<AgentTask> {
    return db.update((d) => {
      const task: AgentTask = { ...input, id: randomUUID(), status: "running", startedAt: now() };
      d.tasks.push(task);
      const mine = d.tasks.filter((x) => x.companyId === input.companyId);
      if (mine.length > MAX_TASKS_PER_COMPANY) {
        const drop = new Set(mine.slice(0, mine.length - MAX_TASKS_PER_COMPANY).map((x) => x.id));
        d.tasks = d.tasks.filter((x) => !drop.has(x.id));
      }
      return task;
    });
  },
  async finishTask(id: string, patch: Partial<AgentTask>) {
    return db.update((d) => {
      const t = d.tasks.find((x) => x.id === id);
      if (t) Object.assign(t, patch, { finishedAt: now() });
      return t;
    });
  },
  /**
   * Marks tasks left "running" as failed. Pass 0 on boot so orphaned work from the
   * previous process cannot block the next cycle. The scheduler also calls this each
   * minute with a few minutes' grace so a hung model call cannot stall a company all day.
   */
  async failStaleTasks(olderThanMs = 3 * 60_000, error = "Timed out waiting for the model.") {
    const cutoff = Date.now() - olderThanMs;
    return db.update((d) => {
      let n = 0;
      for (const t of d.tasks) {
        if (t.status === "running" && Date.parse(t.startedAt) < cutoff) {
          t.status = "failed";
          t.error = error;
          t.finishedAt = now();
          n += 1;
        }
      }
      return n;
    });
  },

  // ---- subscriptions & credits ----
  async getSubscription(userId: string): Promise<Subscription> {
    const d = await db.read();
    const existing = d.subscriptions.find((s) => s.userId === userId);
    const period = monthStart();
    if (existing && existing.periodStart === period) return existing;
    return db.update((dd) => {
      let s = dd.subscriptions.find((x) => x.userId === userId);
      if (!s) {
        s = { userId, tier: "free", periodStart: period, creditsUsed: 0, updatedAt: now() };
        dd.subscriptions.push(s);
      } else if (s.periodStart !== period) {
        s.periodStart = period;
        s.creditsUsed = 0;
        s.updatedAt = now();
      }
      return s;
    });
  },
  async setTier(userId: string, tier: TierKey, extra?: Partial<Pick<Subscription, "stripeCustomerId" | "stripeSubscriptionId">>) {
    await this.getSubscription(userId);
    return db.update((d) => {
      const s = d.subscriptions.find((x) => x.userId === userId)!;
      s.tier = tier;
      Object.assign(s, extra);
      s.updatedAt = now();
      return s;
    });
  },
  async findSubscriptionByStripe(subscriptionId?: string | null, customerId?: string | null) {
    const d = await db.read();
    return d.subscriptions.find(
      (s) => (subscriptionId && s.stripeSubscriptionId === subscriptionId) || (customerId && s.stripeCustomerId === customerId),
    );
  },
  async useCredits(userId: string, amount: number) {
    await this.getSubscription(userId);
    return db.update((d) => {
      const s = d.subscriptions.find((x) => x.userId === userId)!;
      s.creditsUsed += amount;
      s.updatedAt = now();
      return s;
    });
  },
  creditsIncluded(tier: TierKey) {
    return TIER_BY_KEY[tier].credits;
  },

  async getConnections(userId: string) {
    const d = await db.read();
    return d.connections.find((x) => x.userId === userId);
  },
  async saveConnections(userId: string, patch: Partial<Omit<AccountConnections, "userId" | "updatedAt">>) {
    return db.update((d) => {
      let row = d.connections.find((x) => x.userId === userId);
      if (!row) {
        row = { userId, updatedAt: now() };
        d.connections.push(row);
      }
      Object.assign(row, patch, { updatedAt: now() });
      const clearable = [
        "resendApiKey",
        "smtpPass",
        "smtpHost",
        "smtpUser",
        "smtpFrom",
        "socialWebhookUrl",
        "adsWebhookUrl",
        "discordWebhookUrl",
        "telegramBotToken",
        "telegramChatId",
      ] as const;
      for (const key of clearable) {
        if (patch[key] === "") delete row[key];
      }
      row.updatedAt = now();
      return row;
    });
  },

  async overview() {
    const d = await db.read();
    return {
      companies: d.companies.length,
      paying: d.subscriptions.filter((s) => s.tier !== "free").length,
      mrr: d.subscriptions.reduce((sum, s) => sum + TIER_BY_KEY[s.tier].price, 0),
      tasks: d.tasks.length,
    };
  },
};

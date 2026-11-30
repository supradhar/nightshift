import { promises as fs } from "node:fs";
import path from "node:path";
import { dataDir } from "@/lib/json-db";
import type { Workflow, Run } from "@/lib/engine/types";
import type { Feedback, Location, ReviewEvent, User } from "@/lib/reviews/types";
import type { AccountConnections, AgentTask, Company, CompanyDocument, Subscription } from "@/lib/nightshift/types";
import type { CompanyProduct } from "@/lib/nightshift/product/types";
import { createLogger } from "@/lib/platform/observability";
import {
  applyPendingMigrations,
  checkPostgresHealth,
  executeNeonSql,
  latestMigrationVersion,
  listAppliedMigrations,
  parseDatabaseUrl,
  resolveStorageBackend,
} from "./driver";
import { planMigrations } from "./migrations";
import {
  companyToUpsertQuery,
  feedbackToUpsertQuery,
  leadToUpsertQuery,
  ledgerToUpsertQuery,
  locationToUpsertQuery,
  productOrderToUpsertQuery,
  productRecordToUpsertQuery,
  productToUpsertQuery,
  reviewEventToUpsertQuery,
  runToUpsertQuery,
  subscriptionToUpsertQuery,
  userToUpsertQuery,
  workflowToUpsertQuery,
} from "./repositories";
import type { DatabaseDiagnostics, SqlParamQuery, TableHealthStat } from "./types";

/**
 * JSON-to-PostgreSQL data inspection, export, synchronization, and diagnostics.
 */

const log = createLogger("db-sync");

interface ReviewsSnapshot {
  users: User[];
  locations: Location[];
  events: ReviewEvent[];
  feedback: Feedback[];
}

interface FlowforgeSnapshot {
  workflows: Workflow[];
  runs: Run[];
}

interface NightshiftSnapshot {
  companies: Company[];
  tasks: AgentTask[];
  docs: CompanyDocument[];
  subscriptions: Subscription[];
  connections: AccountConnections[];
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function readAllJsonSnapshots(): Promise<{
  reviews: ReviewsSnapshot;
  flowforge: FlowforgeSnapshot;
  nightshift: NightshiftSnapshot;
  products: CompanyProduct[];
}> {
  const dir = dataDir();
  const [reviewsData, flowforgeData, nightshiftData] = await Promise.all([
    readJsonFile<Partial<ReviewsSnapshot>>(path.join(dir, "tapreview.json"), {}),
    readJsonFile<Partial<FlowforgeSnapshot>>(path.join(dir, "flowforge.json"), {}),
    readJsonFile<Partial<NightshiftSnapshot>>(path.join(dir, "nightshift.json"), {}),
  ]);

  const appsDir = path.join(dir, "apps");
  const products: CompanyProduct[] = [];
  try {
    const entries = await fs.readdir(appsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const prod = await readJsonFile<CompanyProduct | null>(
        path.join(appsDir, entry.name, "product.json"),
        null,
      );
      if (prod) products.push(prod);
    }
  } catch {
    // No provisioned apps directory yet.
  }

  return {
    reviews: {
      users: reviewsData.users ?? [],
      locations: reviewsData.locations ?? [],
      events: reviewsData.events ?? [],
      feedback: reviewsData.feedback ?? [],
    },
    flowforge: {
      workflows: flowforgeData.workflows ?? [],
      runs: flowforgeData.runs ?? [],
    },
    nightshift: {
      companies: nightshiftData.companies ?? [],
      tasks: nightshiftData.tasks ?? [],
      docs: nightshiftData.docs ?? [],
      subscriptions: nightshiftData.subscriptions ?? [],
      connections: nightshiftData.connections ?? [],
    },
    products,
  };
}

/** Build the ordered batch of idempotent upsert queries for all local JSON data. */
export async function buildSyncBatch(): Promise<{
  queries: SqlParamQuery[];
  counts: Record<string, number>;
}> {
  const snap = await readAllJsonSnapshots();
  const queries: SqlParamQuery[] = [];

  for (const user of snap.reviews.users) queries.push(userToUpsertQuery(user));
  for (const loc of snap.reviews.locations) queries.push(locationToUpsertQuery(loc));
  for (const ev of snap.reviews.events) queries.push(reviewEventToUpsertQuery(ev));
  for (const fb of snap.reviews.feedback) queries.push(feedbackToUpsertQuery(fb));

  for (const wf of snap.flowforge.workflows) queries.push(workflowToUpsertQuery(wf));
  for (const run of snap.flowforge.runs) queries.push(runToUpsertQuery(run));

  const connByUser = new Map(snap.nightshift.connections.map((c) => [c.userId, c]));
  for (const sub of snap.nightshift.subscriptions) {
    queries.push(subscriptionToUpsertQuery(sub, connByUser.get(sub.userId)));
  }

  let leadCount = 0;
  let ledgerCount = 0;
  for (const company of snap.nightshift.companies) {
    queries.push(companyToUpsertQuery(company));
    for (const lead of company.leads ?? []) {
      queries.push(leadToUpsertQuery(company.id, lead));
      leadCount += 1;
    }
    for (const entry of company.ledger ?? []) {
      queries.push(ledgerToUpsertQuery(company.id, entry));
      ledgerCount += 1;
    }
  }

  let recordCount = 0;
  let orderCount = 0;
  for (const prod of snap.products) {
    queries.push(productToUpsertQuery(prod));
    for (const [entityKey, rows] of Object.entries(prod.tables ?? {})) {
      for (const row of rows) {
        queries.push(productRecordToUpsertQuery(prod.companyId, entityKey, row));
        recordCount += 1;
      }
    }
    for (const order of prod.orders ?? []) {
      queries.push(productOrderToUpsertQuery(prod.companyId, order));
      orderCount += 1;
    }
  }

  return {
    queries,
    counts: {
      users: snap.reviews.users.length,
      locations: snap.reviews.locations.length,
      review_events: snap.reviews.events.length,
      review_feedback: snap.reviews.feedback.length,
      workflows: snap.flowforge.workflows.length,
      workflow_runs: snap.flowforge.runs.length,
      nightshift_accounts: snap.nightshift.subscriptions.length,
      companies: snap.nightshift.companies.length,
      company_leads: leadCount,
      company_ledger: ledgerCount,
      company_products: snap.products.length,
      product_records: recordCount,
      product_orders: orderCount,
    },
  };
}

/** Sync all local JSON files to PostgreSQL after applying pending schema migrations. */
export async function syncJsonToPostgres(connectionString?: string): Promise<{
  appliedMigrations: string[];
  executedQueries: number;
  counts: Record<string, number>;
}> {
  const migResult = await applyPendingMigrations(connectionString);
  const { queries, counts } = await buildSyncBatch();
  let executed = 0;
  for (const q of queries) {
    await executeNeonSql(q, [], { connectionString });
    executed += 1;
  }
  log.info("Synced JSON snapshot to PostgreSQL", { executedQueries: executed, counts });
  return {
    appliedMigrations: migResult.appliedNow,
    executedQueries: executed,
    counts,
  };
}

/** Collect full database & table parity diagnostics for the admin database console. */
export async function getDatabaseDiagnostics(connectionString?: string): Promise<DatabaseDiagnostics> {
  const backend = resolveStorageBackend();
  const parsedUrl = parseDatabaseUrl(connectionString) ?? undefined;
  const { counts } = await buildSyncBatch();
  const health = parsedUrl ? await checkPostgresHealth(connectionString) : { reachable: false };

  let migrationVersion = 0;
  let pendingMigrations = latestMigrationVersion();

  if (health.reachable) {
    const applied = await listAppliedMigrations(connectionString);
    const plan = planMigrations(applied);
    migrationVersion = plan.currentVersion;
    pendingMigrations = plan.pending.length;
  }

  const tables: TableHealthStat[] = [];
  for (const [table, jsonRows] of Object.entries(counts)) {
    let pgRows: number | null = null;
    if (health.reachable) {
      try {
        const res = await executeNeonSql<{ cnt: number }>(`SELECT COUNT(*)::int AS cnt FROM "${table}"`, [], {
          connectionString,
          timeoutMs: 3_000,
        });
        pgRows = Number(res.rows[0]?.cnt ?? 0);
      } catch {
        pgRows = null;
      }
    }
    tables.push({
      table,
      jsonRows,
      pgRows,
      inSync: pgRows === null ? null : pgRows >= jsonRows,
    });
  }

  return {
    backend,
    configured: Boolean(parsedUrl),
    parsedUrl,
    reachable: health.reachable,
    latencyMs: health.latencyMs,
    serverVersion: health.serverVersion,
    error: health.error,
    tables,
    migrationVersion,
    pendingMigrations,
  };
}

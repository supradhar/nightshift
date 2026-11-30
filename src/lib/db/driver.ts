import { maskSecret } from "@/lib/platform/crypto";
import { createLogger } from "@/lib/platform/observability";
import type {
  AppliedMigrationRecord,
  ParsedDatabaseUrl,
  QueryResult,
  QueryResultRow,
  SqlParamQuery,
  StorageBackend,
} from "./types";
import { MIGRATIONS, planMigrations } from "./migrations";

/**
 * Neon / PostgreSQL connection URL parser and Neon serverless HTTP SQL client.
 * Falls back cleanly to local JSON storage when DATABASE_URL is unset.
 */

const log = createLogger("db-driver");

export function resolveStorageBackend(): StorageBackend {
  return process.env.DATABASE_URL?.trim() ? "postgres" : "json";
}

export function parseDatabaseUrl(rawUrl = process.env.DATABASE_URL?.trim() ?? ""): ParsedDatabaseUrl | null {
  if (!rawUrl) return null;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  const proto = parsed.protocol.replace(/:$/, "");
  if (proto !== "postgres" && proto !== "postgresql") return null;

  const host = parsed.hostname;
  const port = parsed.port ? Number(parsed.port) : 5432;
  const database = parsed.pathname.replace(/^\//, "") || "neondb";
  const username = decodeURIComponent(parsed.username || "postgres");
  const sslMode = parsed.searchParams.get("sslmode") ?? (host.includes("neon.tech") ? "require" : "prefer");
  const isNeon = host.includes("neon.tech");
  const httpEndpoint = `https://${host}/sql`;

  const maskedPass = parsed.password ? maskSecret(decodeURIComponent(parsed.password), 1, 1) : "";
  const authPrefix = username ? `${username}${maskedPass ? `:${maskedPass}` : ""}@` : "";
  const rawMasked = `${proto}://${authPrefix}${host}:${port}/${database}?sslmode=${sslMode}`;

  return {
    rawMasked,
    protocol: proto,
    host,
    port,
    database,
    username,
    sslMode,
    isNeon,
    httpEndpoint,
  };
}

export interface NeonHttpClientOptions {
  connectionString?: string;
  timeoutMs?: number;
}

/**
 * Execute a parameterized SQL query against Neon's serverless HTTP `/sql` endpoint.
 * This requires no native pg drivers and works across Node & Edge runtimes.
 */
export async function executeNeonSql<T extends QueryResultRow = QueryResultRow>(
  query: SqlParamQuery | string,
  params: unknown[] = [],
  options: NeonHttpClientOptions = {},
): Promise<QueryResult<T>> {
  const connStr = options.connectionString?.trim() || process.env.DATABASE_URL?.trim();
  if (!connStr) {
    throw new Error("DATABASE_URL is not configured; cannot execute PostgreSQL query.");
  }
  const parsed = parseDatabaseUrl(connStr);
  if (!parsed) {
    throw new Error("DATABASE_URL is not a valid postgres:// or postgresql:// URI.");
  }

  const sqlText = typeof query === "string" ? query : query.text;
  const sqlParams = typeof query === "string" ? params : query.params;
  const started = Date.now();

  const res = await fetch(parsed.httpEndpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Neon-Connection-String": connStr,
      "Neon-Raw-Text-Output": "false",
      "Neon-Array-Mode": "false",
    },
    body: JSON.stringify({ query: sqlText, params: sqlParams }),
    signal: AbortSignal.timeout(options.timeoutMs ?? 12_000),
  });

  const payload = (await res.json().catch(() => ({}))) as {
    rows?: T[];
    rowCount?: number;
    message?: string;
    code?: string;
  };

  if (!res.ok) {
    const errMsg = payload.message || `Neon HTTP SQL error (${res.status})`;
    log.error("SQL execution failed", { status: res.status, code: payload.code, errMsg });
    throw new Error(errMsg);
  }

  const rows = Array.isArray(payload.rows) ? payload.rows : [];
  return {
    rows,
    rowCount: typeof payload.rowCount === "number" ? payload.rowCount : rows.length,
    durationMs: Date.now() - started,
  };
}

/** Check connectivity and PostgreSQL server version. */
export async function checkPostgresHealth(connectionString?: string): Promise<{
  reachable: boolean;
  latencyMs?: number;
  serverVersion?: string;
  error?: string;
}> {
  const conn = connectionString?.trim() || process.env.DATABASE_URL?.trim();
  if (!conn) {
    return { reachable: false, error: "DATABASE_URL is not set" };
  }
  try {
    const res = await executeNeonSql<{ version: string }>("SELECT version() AS version", [], {
      connectionString: conn,
      timeoutMs: 5_000,
    });
    return {
      reachable: true,
      latencyMs: res.durationMs,
      serverVersion: res.rows[0]?.version ?? "PostgreSQL",
    };
  } catch (err) {
    return {
      reachable: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/** Fetch applied migrations from `schema_migrations` if present. */
export async function listAppliedMigrations(connectionString?: string): Promise<AppliedMigrationRecord[]> {
  try {
    const res = await executeNeonSql<{
      id: string;
      version: number;
      name: string;
      checksum: string;
      applied_at: string;
      duration_ms: number;
    }>(
      "SELECT id, version, name, checksum, applied_at, duration_ms FROM schema_migrations ORDER BY version ASC",
      [],
      { connectionString },
    );
    return res.rows.map((r) => ({
      id: String(r.id),
      version: Number(r.version),
      name: String(r.name),
      checksum: String(r.checksum),
      appliedAt: String(r.applied_at),
      durationMs: Number(r.duration_ms ?? 0),
    }));
  } catch {
    return [];
  }
}

/** Run all pending up-migrations against Neon Postgres in sequential order. */
export async function applyPendingMigrations(connectionString?: string): Promise<{
  appliedNow: string[];
  alreadyApplied: number;
  warnings: string[];
}> {
  const existing = await listAppliedMigrations(connectionString);
  const plan = planMigrations(existing);
  const appliedNow: string[] = [];

  for (const migration of plan.pending) {
    const started = Date.now();
    for (const stmt of migration.upSql) {
      await executeNeonSql(stmt, [], { connectionString });
    }
    const elapsed = Date.now() - started;
    await executeNeonSql(
      `INSERT INTO schema_migrations (id, version, name, checksum, duration_ms)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id) DO NOTHING`,
      [migration.id, migration.version, migration.name, migration.checksum, elapsed],
      { connectionString },
    );
    appliedNow.push(migration.id);
    log.info("Applied database migration", { migrationId: migration.id, elapsedMs: elapsed });
  }

  return {
    appliedNow,
    alreadyApplied: existing.length,
    warnings: plan.driftWarnings,
  };
}

export function latestMigrationVersion(): number {
  return MIGRATIONS.reduce((max, m) => Math.max(max, m.version), 0);
}

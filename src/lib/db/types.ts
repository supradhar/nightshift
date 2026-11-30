/**
 * Core types for the PostgreSQL / Neon database layer, query builder,
 * versioned migrations, and JSON-to-Postgres synchronization.
 */

export type StorageBackend = "json" | "postgres";

export interface ParsedDatabaseUrl {
  rawMasked: string;
  protocol: "postgres" | "postgresql";
  host: string;
  port: number;
  database: string;
  username: string;
  sslMode: string;
  isNeon: boolean;
  httpEndpoint: string;
}

export interface SqlParamQuery {
  text: string;
  params: unknown[];
}

export interface QueryResultRow {
  [column: string]: unknown;
}

export interface QueryResult<T extends QueryResultRow = QueryResultRow> {
  rows: T[];
  rowCount: number;
  durationMs: number;
}

export interface MigrationDefinition {
  id: string;
  version: number;
  name: string;
  description: string;
  upSql: string[];
  downSql: string[];
  checksum: string;
}

export interface AppliedMigrationRecord {
  id: string;
  version: number;
  name: string;
  checksum: string;
  appliedAt: string;
  durationMs: number;
}

export interface MigrationPlan {
  currentVersion: number;
  latestVersion: number;
  pending: MigrationDefinition[];
  applied: AppliedMigrationRecord[];
  driftWarnings: string[];
}

export interface TableHealthStat {
  table: string;
  jsonRows: number;
  pgRows: number | null;
  inSync: boolean | null;
}

export interface DatabaseDiagnostics {
  backend: StorageBackend;
  configured: boolean;
  parsedUrl?: ParsedDatabaseUrl;
  reachable: boolean;
  latencyMs?: number;
  serverVersion?: string;
  error?: string;
  tables: TableHealthStat[];
  migrationVersion: number;
  pendingMigrations: number;
}

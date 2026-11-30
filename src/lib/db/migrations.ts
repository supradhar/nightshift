import { sha256Hex } from "@/lib/platform/crypto";
import type { AppliedMigrationRecord, MigrationDefinition, MigrationPlan } from "./types";

/**
 * Versioned PostgreSQL / Neon schema migrations covering TapReview, FlowForge,
 * Nightshift companies, provisioned company apps, runtime webhooks, and audit logs.
 */

function defineMigration(
  version: number,
  name: string,
  description: string,
  upSql: string[],
  downSql: string[],
): MigrationDefinition {
  const id = `${String(version).padStart(3, "0")}_${name}`;
  const checksum = sha256Hex(`${id}\n${upSql.join(";\n")}`);
  return { id, version, name, description, upSql, downSql, checksum };
}

export const MIGRATIONS: MigrationDefinition[] = [
  defineMigration(
    1,
    "tapreview_core",
    "Accounts, sessions, password resets, review locations, events, and private feedback",
    [
      `CREATE TABLE IF NOT EXISTS schema_migrations (
        id TEXT PRIMARY KEY,
        version INTEGER NOT NULL UNIQUE,
        name TEXT NOT NULL,
        checksum TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        duration_ms INTEGER NOT NULL DEFAULT 0
      )`,
      `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        plan TEXT NOT NULL DEFAULT 'free',
        stripe_customer_id TEXT,
        stripe_subscription_id TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
      `CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        expires_at TIMESTAMPTZ NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS locations (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        slug TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        google_review_url TEXT NOT NULL,
        tagline TEXT NOT NULL DEFAULT '',
        accent TEXT NOT NULL DEFAULT '#18181b',
        notify_email TEXT NOT NULL DEFAULT '',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
      `CREATE TABLE IF NOT EXISTS review_events (
        id TEXT PRIMARY KEY,
        location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
        type TEXT NOT NULL,
        rating INTEGER,
        src TEXT,
        ts TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
      `CREATE INDEX IF NOT EXISTS idx_review_events_loc_ts ON review_events (location_id, ts DESC)`,
      `CREATE TABLE IF NOT EXISTS review_feedback (
        id TEXT PRIMARY KEY,
        location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
        rating INTEGER NOT NULL,
        message TEXT NOT NULL,
        name TEXT NOT NULL DEFAULT '',
        contact TEXT NOT NULL DEFAULT '',
        resolved BOOLEAN NOT NULL DEFAULT FALSE,
        ts TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
    ],
    [
      "DROP TABLE IF EXISTS review_feedback",
      "DROP TABLE IF EXISTS review_events",
      "DROP TABLE IF EXISTS locations",
      "DROP TABLE IF EXISTS sessions",
      "DROP TABLE IF EXISTS users",
    ],
  ),

  defineMigration(
    2,
    "flowforge_automation",
    "Automation workflows, triggers, step definitions, and execution run logs",
    [
      `CREATE TABLE IF NOT EXISTS workflows (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        enabled BOOLEAN NOT NULL DEFAULT TRUE,
        trigger_json JSONB NOT NULL,
        steps_json JSONB NOT NULL,
        vars_json JSONB NOT NULL DEFAULT '{}'::jsonb,
        template_id TEXT,
        run_count INTEGER NOT NULL DEFAULT 0,
        last_run_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
      `CREATE TABLE IF NOT EXISTS workflow_runs (
        id TEXT PRIMARY KEY,
        workflow_id TEXT NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
        workflow_name TEXT NOT NULL,
        triggered_by TEXT NOT NULL,
        status TEXT NOT NULL,
        started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        finished_at TIMESTAMPTZ,
        duration_ms INTEGER,
        input_json JSONB NOT NULL DEFAULT '{}'::jsonb,
        logs_json JSONB NOT NULL DEFAULT '[]'::jsonb,
        error TEXT
      )`,
      `CREATE INDEX IF NOT EXISTS idx_workflow_runs_wf_started ON workflow_runs (workflow_id, started_at DESC)`,
    ],
    ["DROP TABLE IF EXISTS workflow_runs", "DROP TABLE IF EXISTS workflows"],
  ),

  defineMigration(
    3,
    "nightshift_companies",
    "Nightshift AI accounts, companies, leads, inbox messages, ledger, agent tasks, and docs",
    [
      `CREATE TABLE IF NOT EXISTS nightshift_accounts (
        user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        tier TEXT NOT NULL DEFAULT 'free',
        credits_used INTEGER NOT NULL DEFAULT 0,
        credits_reset_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        stripe_customer_id TEXT,
        stripe_subscription_id TEXT,
        connections_json JSONB NOT NULL DEFAULT '{}'::jsonb
      )`,
      `CREATE TABLE IF NOT EXISTS companies (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        slug TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        idea TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        target_customer TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'planning',
        website_status TEXT NOT NULL DEFAULT 'not_started',
        website_html TEXT,
        website_updated_at TIMESTAMPTZ,
        external_url TEXT,
        auto_run BOOLEAN NOT NULL DEFAULT TRUE,
        run_cadence TEXT NOT NULL DEFAULT 'always',
        run_hour INTEGER NOT NULL DEFAULT 2,
        timezone TEXT NOT NULL DEFAULT 'UTC',
        last_run_at TIMESTAMPTZ,
        last_evening_date TEXT,
        pending_cycle_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
      `CREATE TABLE IF NOT EXISTS company_leads (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        email TEXT NOT NULL,
        company_name TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL DEFAULT 'paste',
        sequence_step INTEGER NOT NULL DEFAULT 0,
        contacted_at TIMESTAMPTZ,
        last_subject TEXT,
        last_emailed_at TIMESTAMPTZ
      )`,
      `CREATE INDEX IF NOT EXISTS idx_company_leads_company ON company_leads (company_id, email)`,
      `CREATE TABLE IF NOT EXISTS company_tasks (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        agent TEXT NOT NULL,
        summary TEXT NOT NULL,
        status TEXT NOT NULL,
        started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        finished_at TIMESTAMPTZ
      )`,
      `CREATE TABLE IF NOT EXISTS company_docs (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        agent TEXT NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
      `CREATE TABLE IF NOT EXISTS company_ledger (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        entry_date TEXT NOT NULL,
        kind TEXT NOT NULL,
        label TEXT NOT NULL,
        amount NUMERIC(12, 2) NOT NULL
      )`,
    ],
    [
      "DROP TABLE IF EXISTS company_ledger",
      "DROP TABLE IF EXISTS company_docs",
      "DROP TABLE IF EXISTS company_tasks",
      "DROP TABLE IF EXISTS company_leads",
      "DROP TABLE IF EXISTS companies",
      "DROP TABLE IF EXISTS nightshift_accounts",
    ],
  ),

  defineMigration(
    4,
    "nightshift_products",
    "Provisioned company products, spec entities, records, orders, sessions, and build plans",
    [
      `CREATE TABLE IF NOT EXISTS company_products (
        company_id TEXT PRIMARY KEY REFERENCES companies(id) ON DELETE CASCADE,
        slug TEXT NOT NULL UNIQUE,
        provisioned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        plan_json JSONB NOT NULL,
        spec_json JSONB,
        brand_json JSONB,
        features_json JSONB NOT NULL DEFAULT '[]'::jsonb,
        github_repo TEXT,
        last_health_at TIMESTAMPTZ,
        last_health_ok BOOLEAN
      )`,
      `CREATE TABLE IF NOT EXISTS product_records (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        entity_key TEXT NOT NULL,
        fields_json JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
      `CREATE INDEX IF NOT EXISTS idx_product_records_entity ON product_records (company_id, entity_key)`,
      `CREATE TABLE IF NOT EXISTS product_orders (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        email TEXT NOT NULL,
        name TEXT NOT NULL DEFAULT '',
        amount_cents INTEGER NOT NULL,
        currency TEXT NOT NULL DEFAULT 'usd',
        status TEXT NOT NULL,
        stripe_session_id TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        paid_at TIMESTAMPTZ
      )`,
    ],
    ["DROP TABLE IF EXISTS product_orders", "DROP TABLE IF EXISTS product_records", "DROP TABLE IF EXISTS company_products"],
  ),

  defineMigration(
    5,
    "runtime_webhooks_audit",
    "Per-company outbound webhooks, delivery logs, scoped API keys, and hash-chained audit logs",
    [
      `CREATE TABLE IF NOT EXISTS company_webhooks (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        url TEXT NOT NULL,
        secret_hash TEXT NOT NULL,
        events_json JSONB NOT NULL DEFAULT '[]'::jsonb,
        enabled BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
      `CREATE TABLE IF NOT EXISTS webhook_deliveries (
        id TEXT PRIMARY KEY,
        webhook_id TEXT NOT NULL REFERENCES company_webhooks(id) ON DELETE CASCADE,
        event_type TEXT NOT NULL,
        status_code INTEGER,
        attempt INTEGER NOT NULL DEFAULT 1,
        ok BOOLEAN NOT NULL,
        error TEXT,
        delivered_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
      `CREATE TABLE IF NOT EXISTS company_api_keys (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        prefix TEXT NOT NULL,
        key_hash TEXT NOT NULL UNIQUE,
        scopes_json JSONB NOT NULL DEFAULT '[]'::jsonb,
        expires_at TIMESTAMPTZ,
        last_used_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
      `CREATE TABLE IF NOT EXISTS audit_log (
        id TEXT PRIMARY KEY,
        scope TEXT NOT NULL,
        actor TEXT NOT NULL,
        action TEXT NOT NULL,
        target TEXT NOT NULL,
        meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
        prev_hash TEXT NOT NULL,
        entry_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
      `CREATE INDEX IF NOT EXISTS idx_audit_log_scope_ts ON audit_log (scope, created_at DESC)`,
    ],
    [
      "DROP TABLE IF EXISTS audit_log",
      "DROP TABLE IF EXISTS company_api_keys",
      "DROP TABLE IF EXISTS webhook_deliveries",
      "DROP TABLE IF EXISTS company_webhooks",
    ],
  ),

  defineMigration(
    6,
    "analytics_telemetry",
    "Agent intelligence evaluations, token telemetry, and TapReview campaign experiments",
    [
      `CREATE TABLE IF NOT EXISTS agent_telemetry (
        id TEXT PRIMARY KEY,
        company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
        agent TEXT NOT NULL,
        model TEXT NOT NULL,
        prompt_tokens INTEGER NOT NULL DEFAULT 0,
        completion_tokens INTEGER NOT NULL DEFAULT 0,
        latency_ms INTEGER NOT NULL DEFAULT 0,
        quality_score INTEGER NOT NULL DEFAULT 0,
        fallback_used BOOLEAN NOT NULL DEFAULT FALSE,
        recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
      `CREATE INDEX IF NOT EXISTS idx_agent_telemetry_company ON agent_telemetry (company_id, recorded_at DESC)`,
      `CREATE TABLE IF NOT EXISTS review_campaigns (
        id TEXT PRIMARY KEY,
        location_id TEXT NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        channel TEXT NOT NULL,
        variant_a TEXT NOT NULL,
        variant_b TEXT NOT NULL,
        active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`,
    ],
    ["DROP TABLE IF EXISTS review_campaigns", "DROP TABLE IF EXISTS agent_telemetry"],
  ),
];

/** Build a migration execution plan comparing known migrations against applied history. */
export function planMigrations(applied: AppliedMigrationRecord[]): MigrationPlan {
  const byId = new Map(applied.map((a) => [a.id, a]));
  const driftWarnings: string[] = [];
  const pending: MigrationDefinition[] = [];

  for (const m of MIGRATIONS) {
    const existing = byId.get(m.id);
    if (!existing) {
      pending.push(m);
    } else if (existing.checksum !== m.checksum) {
      driftWarnings.push(`Checksum mismatch on migration ${m.id}: applied=${existing.checksum.slice(0, 8)} current=${m.checksum.slice(0, 8)}`);
    }
  }

  const currentVersion = applied.reduce((max, item) => Math.max(max, item.version), 0);
  const latestVersion = MIGRATIONS.reduce((max, item) => Math.max(max, item.version), 0);

  return {
    currentVersion,
    latestVersion,
    pending,
    applied: [...applied].sort((a, b) => a.version - b.version),
    driftWarnings,
  };
}

/** Render a single consolidated SQL script for manual psql / Neon SQL Editor deployment. */
export function renderFullSchemaSql(upToVersion?: number): string {
  const selected = MIGRATIONS.filter((m) => (upToVersion ? m.version <= upToVersion : true));
  const chunks: string[] = [
    "-- Auto-generated from Nightshift/TapReview/FlowForge schema migrations",
    "BEGIN;",
    "",
  ];
  for (const m of selected) {
    chunks.push(`-- Migration ${m.id}: ${m.description}`);
    for (const stmt of m.upSql) {
      chunks.push(`${stmt.trim()};`);
    }
    chunks.push("");
  }
  chunks.push("COMMIT;");
  return `${chunks.join("\n")}\n`;
}

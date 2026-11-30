import type { SpecEntity } from "@/lib/nightshift/product/types";

/**
 * Multi-dialect SQL DDL generator translating Nightshift product entity schemas
 * into PostgreSQL, SQLite, or MySQL CREATE TABLE statements.
 */

export type SqlDialect = "postgres" | "sqlite" | "mysql";

function ident(name: string, dialect: SqlDialect): string {
  const safe = name.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase();
  return dialect === "mysql" ? `\`${safe}\`` : `"${safe}"`;
}

function columnType(fieldType: string, dialect: SqlDialect): string {
  if (fieldType === "date") {
    return dialect === "sqlite" ? "TEXT" : dialect === "mysql" ? "DATE" : "TEXT";
  }
  if (fieldType === "textarea") {
    return dialect === "mysql" ? "LONGTEXT" : "TEXT";
  }
  return dialect === "mysql" ? "VARCHAR(512)" : "TEXT";
}

function timestampType(dialect: SqlDialect): string {
  if (dialect === "postgres") return "TIMESTAMPTZ NOT NULL DEFAULT NOW()";
  if (dialect === "mysql") return "DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP";
  return "TEXT NOT NULL DEFAULT (datetime('now'))";
}

export function compileEntityDdl(entity: SpecEntity, dialect: SqlDialect): string {
  const table = ident(entity.key, dialect);
  const cols: string[] = [
    `  ${ident("id", dialect)} ${dialect === "mysql" ? "VARCHAR(64)" : "TEXT"} PRIMARY KEY`,
  ];

  for (const field of entity.fields) {
    const col = ident(field.key, dialect);
    const type = columnType(field.type, dialect);
    const notNull = field.required ? " NOT NULL" : "";
    cols.push(`  ${col} ${type}${notNull}`);
  }

  cols.push(`  ${ident("created_at", dialect)} ${timestampType(dialect)}`);
  cols.push(`  ${ident("updated_at", dialect)} ${timestampType(dialect)}`);

  const indexName = ident(`idx_${entity.key}_created`, dialect);
  const lines = [
    `CREATE TABLE IF NOT EXISTS ${table} (`,
    cols.join(",\n"),
    ");",
  ];

  if (dialect !== "mysql") {
    lines.push(`CREATE INDEX IF NOT EXISTS ${indexName} ON ${table} (${ident("created_at", dialect)});`);
  }
  return lines.join("\n");
}

export function compileFullDialectSchema(entities: SpecEntity[], dialect: SqlDialect): string {
  const header = `-- Generated ${dialect.toUpperCase()} schema for ${entities.length} Nightshift entities`;
  const blocks = entities.map((e) => compileEntityDdl(e, dialect));
  return [header, "", ...blocks, ""].join("\n\n");
}

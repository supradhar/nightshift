import type { SqlParamQuery } from "./types";

/**
 * Parameterized PostgreSQL query builder with strict identifier validation
 * to prevent SQL injection while building dynamic queries cleanly.
 */

const IDENTIFIER_RE = /^[a-z_][a-z0-9_]*$/i;

export function quoteIdent(identifier: string): string {
  const parts = identifier.split(".");
  for (const part of parts) {
    if (!IDENTIFIER_RE.test(part)) {
      throw new Error(`Unsafe SQL identifier: "${identifier}"`);
    }
  }
  return parts.map((p) => `"${p}"`).join(".");
}

export type WhereOp = "=" | "!=" | ">" | ">=" | "<" | "<=" | "ILIKE" | "LIKE";

export interface WhereClause {
  column: string;
  op: WhereOp;
  value: unknown;
}

export interface OrderClause {
  column: string;
  direction: "ASC" | "DESC";
}

export class SelectBuilder {
  private readonly columns: string[];
  private readonly wheres: WhereClause[] = [];
  private readonly nullChecks: Array<{ column: string; isNull: boolean }> = [];
  private readonly inClauses: Array<{ column: string; values: unknown[] }> = [];
  private readonly orders: OrderClause[] = [];
  private limitVal?: number;
  private offsetVal?: number;

  constructor(
    private readonly table: string,
    columns: string[] = ["*"],
  ) {
    this.columns = columns;
  }

  where(column: string, op: WhereOp, value: unknown): this {
    this.wheres.push({ column, op, value });
    return this;
  }

  eq(column: string, value: unknown): this {
    return this.where(column, "=", value);
  }

  whereNull(column: string): this {
    this.nullChecks.push({ column, isNull: true });
    return this;
  }

  whereNotNull(column: string): this {
    this.nullChecks.push({ column, isNull: false });
    return this;
  }

  whereIn(column: string, values: unknown[]): this {
    this.inClauses.push({ column, values });
    return this;
  }

  orderBy(column: string, direction: "ASC" | "DESC" = "ASC"): this {
    this.orders.push({ column, direction });
    return this;
  }

  limit(n: number): this {
    if (!Number.isInteger(n) || n < 0) throw new Error(`Invalid LIMIT: ${n}`);
    this.limitVal = n;
    return this;
  }

  offset(n: number): this {
    if (!Number.isInteger(n) || n < 0) throw new Error(`Invalid OFFSET: ${n}`);
    this.offsetVal = n;
    return this;
  }

  build(): SqlParamQuery {
    const params: unknown[] = [];
    const cols =
      this.columns.length === 1 && this.columns[0] === "*"
        ? "*"
        : this.columns.map((c) => quoteIdent(c)).join(", ");

    const conditions: string[] = [];
    for (const w of this.wheres) {
      params.push(w.value);
      conditions.push(`${quoteIdent(w.column)} ${w.op} $${params.length}`);
    }
    for (const nc of this.nullChecks) {
      conditions.push(`${quoteIdent(nc.column)} IS ${nc.isNull ? "NULL" : "NOT NULL"}`);
    }
    for (const ic of this.inClauses) {
      if (!ic.values.length) {
        conditions.push("1 = 0");
      } else {
        const placeholders = ic.values.map((v) => {
          params.push(v);
          return `$${params.length}`;
        });
        conditions.push(`${quoteIdent(ic.column)} IN (${placeholders.join(", ")})`);
      }
    }

    const parts = [`SELECT ${cols} FROM ${quoteIdent(this.table)}`];
    if (conditions.length) parts.push(`WHERE ${conditions.join(" AND ")}`);
    if (this.orders.length) {
      parts.push(
        `ORDER BY ${this.orders.map((o) => `${quoteIdent(o.column)} ${o.direction}`).join(", ")}`,
      );
    }
    if (this.limitVal !== undefined) parts.push(`LIMIT ${this.limitVal}`);
    if (this.offsetVal !== undefined) parts.push(`OFFSET ${this.offsetVal}`);

    return { text: parts.join(" "), params };
  }
}

export function buildInsert(
  table: string,
  row: Record<string, unknown>,
  options: { conflictTarget?: string[]; updateOnConflict?: boolean; returning?: string[] } = {},
): SqlParamQuery {
  const entries = Object.entries(row).filter(([, val]) => val !== undefined);
  if (!entries.length) throw new Error(`Cannot build empty INSERT for ${table}`);

  const cols = entries.map(([k]) => quoteIdent(k));
  const params = entries.map(([, val]) => val);
  const placeholders = params.map((_, idx) => `$${idx + 1}`);

  let text = `INSERT INTO ${quoteIdent(table)} (${cols.join(", ")}) VALUES (${placeholders.join(", ")})`;

  if (options.conflictTarget?.length) {
    const conflictCols = options.conflictTarget.map(quoteIdent).join(", ");
    if (options.updateOnConflict) {
      const targetSet = new Set(options.conflictTarget);
      const updates = entries
        .filter(([k]) => !targetSet.has(k))
        .map(([k]) => `${quoteIdent(k)} = EXCLUDED.${quoteIdent(k)}`);
      if (updates.length) {
        text += ` ON CONFLICT (${conflictCols}) DO UPDATE SET ${updates.join(", ")}`;
      } else {
        text += ` ON CONFLICT (${conflictCols}) DO NOTHING`;
      }
    } else {
      text += ` ON CONFLICT (${conflictCols}) DO NOTHING`;
    }
  }

  if (options.returning?.length) {
    text += ` RETURNING ${options.returning.map(quoteIdent).join(", ")}`;
  }

  return { text, params };
}

export function buildUpdate(
  table: string,
  patch: Record<string, unknown>,
  where: Record<string, unknown>,
  returning?: string[],
): SqlParamQuery {
  const setEntries = Object.entries(patch).filter(([, v]) => v !== undefined);
  const whereEntries = Object.entries(where).filter(([, v]) => v !== undefined);
  if (!setEntries.length) throw new Error(`Cannot build empty UPDATE for ${table}`);
  if (!whereEntries.length) throw new Error(`Refusing UPDATE without WHERE clause on ${table}`);

  const params: unknown[] = [];
  const sets = setEntries.map(([k, v]) => {
    params.push(v);
    return `${quoteIdent(k)} = $${params.length}`;
  });
  const conds = whereEntries.map(([k, v]) => {
    params.push(v);
    return `${quoteIdent(k)} = $${params.length}`;
  });

  let text = `UPDATE ${quoteIdent(table)} SET ${sets.join(", ")} WHERE ${conds.join(" AND ")}`;
  if (returning?.length) {
    text += ` RETURNING ${returning.map(quoteIdent).join(", ")}`;
  }
  return { text, params };
}

export function buildDelete(table: string, where: Record<string, unknown>): SqlParamQuery {
  const entries = Object.entries(where).filter(([, v]) => v !== undefined);
  if (!entries.length) throw new Error(`Refusing DELETE without WHERE clause on ${table}`);

  const params: unknown[] = [];
  const conds = entries.map(([k, v]) => {
    params.push(v);
    return `${quoteIdent(k)} = $${params.length}`;
  });
  return {
    text: `DELETE FROM ${quoteIdent(table)} WHERE ${conds.join(" AND ")}`,
    params,
  };
}

export function selectFrom(table: string, columns: string[] = ["*"]): SelectBuilder {
  return new SelectBuilder(table, columns);
}

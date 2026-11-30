/**
 * Structured filter, sort, group-by aggregation, and cursor pagination engine
 * for in-memory JSON collections and Nightshift product entity tables.
 */

export type FilterOperator =
  | "eq"
  | "neq"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "contains"
  | "startsWith"
  | "in"
  | "notIn"
  | "between"
  | "isEmpty"
  | "isNotEmpty";

export interface FilterPredicate {
  field: string;
  op: FilterOperator;
  value?: unknown;
  valueEnd?: unknown;
}

export interface SortSpec {
  field: string;
  direction: "asc" | "desc";
}

export interface QueryOptions {
  filters?: FilterPredicate[];
  search?: { query: string; fields: string[] };
  sort?: SortSpec[];
  limit?: number;
  offset?: number;
  cursor?: string;
}

export interface QueryPageResult<T> {
  items: T[];
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export type AggregateOp = "count" | "sum" | "avg" | "min" | "max";

export interface AggregateSpec {
  alias: string;
  op: AggregateOp;
  field?: string;
}

export function encodeCursor(offset: number): string {
  return Buffer.from(JSON.stringify({ offset }), "utf8").toString("base64url");
}

export function decodeCursor(cursor: string | undefined): number {
  if (!cursor) return 0;
  try {
    const raw = Buffer.from(cursor, "base64url").toString("utf8");
    const parsed = JSON.parse(raw) as { offset?: unknown };
    const n = Number(parsed.offset);
    return Number.isInteger(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function readNestedField(obj: unknown, fieldPath: string): unknown {
  const parts = fieldPath.split(".");
  let cur: unknown = obj;
  for (const part of parts) {
    if (cur === null || cur === undefined || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return cur;
}

function toComparableNumber(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string" && val.trim() !== "") {
    const n = Number(val);
    if (Number.isFinite(n)) return n;
    const d = Date.parse(val);
    if (Number.isFinite(d)) return d;
  }
  return null;
}

export function matchesPredicate(item: unknown, pred: FilterPredicate): boolean {
  const raw = readNestedField(item, pred.field);
  const str = raw === null || raw === undefined ? "" : String(raw);

  switch (pred.op) {
    case "isEmpty":
      return str.trim().length === 0;
    case "isNotEmpty":
      return str.trim().length > 0;
    case "eq":
      return raw === pred.value || str === String(pred.value ?? "");
    case "neq":
      return raw !== pred.value && str !== String(pred.value ?? "");
    case "contains":
      return str.toLowerCase().includes(String(pred.value ?? "").toLowerCase());
    case "startsWith":
      return str.toLowerCase().startsWith(String(pred.value ?? "").toLowerCase());
    case "in": {
      const arr = Array.isArray(pred.value) ? pred.value : [];
      return arr.some((v) => v === raw || String(v) === str);
    }
    case "notIn": {
      const arr = Array.isArray(pred.value) ? pred.value : [];
      return !arr.some((v) => v === raw || String(v) === str);
    }
    case "gt":
    case "gte":
    case "lt":
    case "lte": {
      const a = toComparableNumber(raw);
      const b = toComparableNumber(pred.value);
      if (a === null || b === null) return false;
      if (pred.op === "gt") return a > b;
      if (pred.op === "gte") return a >= b;
      if (pred.op === "lt") return a < b;
      return a <= b;
    }
    case "between": {
      const a = toComparableNumber(raw);
      const lo = toComparableNumber(pred.value);
      const hi = toComparableNumber(pred.valueEnd);
      if (a === null || lo === null || hi === null) return false;
      return a >= lo && a <= hi;
    }
  }
}

export function compareValues(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a === undefined || a === null) return -1;
  if (b === undefined || b === null) return 1;
  const na = toComparableNumber(a);
  const nb = toComparableNumber(b);
  if (na !== null && nb !== null) return na - nb;
  return String(a).localeCompare(String(b));
}

export function applyQuery<T>(records: T[], options: QueryOptions = {}): QueryPageResult<T> {
  let result = records;

  if (options.filters?.length) {
    result = result.filter((row) => options.filters!.every((pred) => matchesPredicate(row, pred)));
  }

  if (options.search?.query.trim() && options.search.fields.length) {
    const q = options.search.query.trim().toLowerCase();
    result = result.filter((row) =>
      options.search!.fields.some((f) =>
        String(readNestedField(row, f) ?? "").toLowerCase().includes(q),
      ),
    );
  }

  if (options.sort?.length) {
    result = [...result].sort((a, b) => {
      for (const s of options.sort!) {
        const cmp = compareValues(readNestedField(a, s.field), readNestedField(b, s.field));
        if (cmp !== 0) return s.direction === "desc" ? -cmp : cmp;
      }
      return 0;
    });
  }

  const total = result.length;
  const offset = options.cursor ? decodeCursor(options.cursor) : Math.max(0, options.offset ?? 0);
  const limit = Math.max(1, Math.min(500, options.limit ?? 50));
  const slice = result.slice(offset, offset + limit);
  const hasMore = offset + slice.length < total;

  return {
    items: slice,
    total,
    offset,
    limit,
    hasMore,
    nextCursor: hasMore ? encodeCursor(offset + slice.length) : null,
  };
}

export function aggregateRecords<T>(
  records: T[],
  groupByField: string | null,
  specs: AggregateSpec[],
): Array<Record<string, unknown>> {
  const groups = new Map<string, T[]>();
  for (const row of records) {
    const key = groupByField ? String(readNestedField(row, groupByField) ?? "(empty)") : "_all";
    const list = groups.get(key) ?? [];
    list.push(row);
    groups.set(key, list);
  }

  const out: Array<Record<string, unknown>> = [];
  for (const [groupKey, rows] of groups.entries()) {
    const record: Record<string, unknown> = groupByField ? { [groupByField]: groupKey } : {};
    for (const spec of specs) {
      if (spec.op === "count") {
        record[spec.alias] = rows.length;
        continue;
      }
      const nums = rows
        .map((r) => toComparableNumber(spec.field ? readNestedField(r, spec.field) : undefined))
        .filter((n): n is number => n !== null);
      if (!nums.length) {
        record[spec.alias] = 0;
        continue;
      }
      if (spec.op === "sum") record[spec.alias] = nums.reduce((s, n) => s + n, 0);
      else if (spec.op === "avg") record[spec.alias] = Number((nums.reduce((s, n) => s + n, 0) / nums.length).toFixed(2));
      else if (spec.op === "min") record[spec.alias] = Math.min(...nums);
      else record[spec.alias] = Math.max(...nums);
    }
    out.push(record);
  }
  return out;
}

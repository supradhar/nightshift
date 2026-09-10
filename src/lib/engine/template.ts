/**
 * Minimal mustache-style templating: `{{path.to.value}}`.
 * Paths resolve against the run context (trigger payload, vars, saved step outputs).
 * Unresolved paths render as an empty string so a missing field never crashes a run.
 */
export type Context = Record<string, unknown>;

export function getPath(ctx: Context, path: string): unknown {
  const parts = path.trim().split(".");
  let cur: unknown = ctx;
  for (const part of parts) {
    if (cur === null || cur === undefined) return undefined;
    if (Array.isArray(cur) && /^\d+$/.test(part)) {
      cur = cur[Number(part)];
    } else if (typeof cur === "object") {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return cur;
}

export function stringify(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

export function render(template: string, ctx: Context): string {
  if (!template) return "";
  return template.replace(/\{\{\s*([\w.\-[\]]+)\s*\}\}/g, (_, path: string) =>
    stringify(getPath(ctx, path)),
  );
}

/**
 * Resolve a value that may be either a template string or a bare path.
 * Used by condition steps so both `{{payload.amount}}` and `payload.amount` work.
 */
export function resolveValue(expr: string, ctx: Context): unknown {
  const trimmed = expr.trim();
  const single = trimmed.match(/^\{\{\s*([\w.\-[\]]+)\s*\}\}$/);
  if (single) return getPath(ctx, single[1]);
  if (/^[\w.\-]+$/.test(trimmed) && getPath(ctx, trimmed) !== undefined) {
    return getPath(ctx, trimmed);
  }
  return render(trimmed, ctx);
}

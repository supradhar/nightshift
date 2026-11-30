import { getPath, render, type Context } from "@/lib/engine/template";

/**
 * Declarative JSON payload mapper transforming trigger inputs & step outputs
 * into normalized shapes for outbound FlowForge connectors.
 */

export type MappingRule =
  | { kind: "path"; source: string; fallback?: unknown }
  | { kind: "template"; template: string }
  | { kind: "const"; value: unknown };

export function transformPayload(
  schema: Record<string, MappingRule>,
  ctx: Context,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [targetKey, rule] of Object.entries(schema)) {
    switch (rule.kind) {
      case "const":
        out[targetKey] = rule.value;
        break;
      case "template":
        out[targetKey] = render(rule.template, ctx);
        break;
      case "path": {
        const val = getPath(ctx, rule.source);
        out[targetKey] = val !== undefined ? val : rule.fallback ?? null;
        break;
      }
    }
  }
  return out;
}

/** Flatten a nested JSON object into dotted `a.b.0` keys for CSV or form mapping. */
export function flattenJsonObject(
  input: Record<string, unknown>,
  prefix = "",
  out: Record<string, string | number | boolean | null> = {},
): Record<string, string | number | boolean | null> {
  for (const [k, v] of Object.entries(input)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v === null || typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
      out[key] = v;
    } else if (Array.isArray(v)) {
      v.forEach((item, idx) => {
        if (item && typeof item === "object") {
          flattenJsonObject(item as Record<string, unknown>, `${key}.${idx}`, out);
        } else {
          out[`${key}.${idx}`] = item === undefined ? null : (item as string | number | boolean | null);
        }
      });
    } else if (typeof v === "object") {
      flattenJsonObject(v as Record<string, unknown>, key, out);
    }
  }
  return out;
}

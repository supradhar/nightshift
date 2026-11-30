import { escapeHtml } from "@/lib/platform/markdown-report";
import type { CompanyProduct, ProductRecord } from "./types";

/**
 * Declarative custom screen compiler turning structured widget definitions
 * into XSS-safe, live-data-hydrated HTML views for `/c/<slug>/app/x/<key>`.
 */

export type ScreenWidget =
  | { type: "kpi_row"; title?: string; items: Array<{ label: string; value: string; hint?: string }> }
  | { type: "entity_table"; entityKey: string; title: string; maxRows?: number }
  | { type: "status_board"; entityKey: string; title: string }
  | { type: "callout"; tone: "info" | "success" | "warn"; heading: string; body: string }
  | { type: "checklist"; title: string; items: Array<{ label: string; done: boolean }> };

export interface DeclarativeScreenSpec {
  key: string;
  title: string;
  nav: string;
  subtitle?: string;
  widgets: ScreenWidget[];
}

function renderEntityTable(product: CompanyProduct, entityKey: string, title: string, maxRows = 25): string {
  const entity = product.spec?.entities.find((e) => e.key === entityKey);
  const rows: ProductRecord[] = (product.tables[entityKey] ?? []).slice(0, maxRows);
  if (!entity) {
    return `<section class="ns-card"><h3>${escapeHtml(title)}</h3><p>Entity "${escapeHtml(entityKey)}" not found.</p></section>`;
  }

  const cols = entity.fields.slice(0, 5);
  const head = cols.map((c) => `<th>${escapeHtml(c.label)}</th>`).join("");
  const body = rows.length
    ? rows
        .map(
          (r) =>
            `<tr>${cols.map((c) => `<td>${escapeHtml(r.fields[c.key] ?? "—")}</td>`).join("")}</tr>`,
        )
        .join("")
    : `<tr><td colspan="${cols.length}">No records yet.</td></tr>`;

  return [
    '<section class="ns-card">',
    `<h3>${escapeHtml(title)} (${rows.length})</h3>`,
    '<div class="ns-table-wrap"><table class="ns-table">',
    `<thead><tr>${head}</tr></thead>`,
    `<tbody>${body}</tbody>`,
    "</table></div>",
    "</section>",
  ].join("");
}

function renderStatusBoard(product: CompanyProduct, entityKey: string, title: string): string {
  const entity = product.spec?.entities.find((e) => e.key === entityKey);
  const rows = product.tables[entityKey] ?? [];
  if (!entity || !entity.statusField) {
    return renderEntityTable(product, entityKey, title);
  }

  const statusKey = entity.statusField;
  const groups = new Map<string, ProductRecord[]>();
  for (const r of rows) {
    const st = r.fields[statusKey] || "Unassigned";
    const arr = groups.get(st) ?? [];
    arr.push(r);
    groups.set(st, arr);
  }

  const columns = [...groups.entries()]
    .map(([status, items]) => {
      const cards = items
        .slice(0, 12)
        .map((it) => `<div class="ns-board-item">${escapeHtml(it.fields[entity.titleField] ?? it.id)}</div>`)
        .join("");
      return `<div class="ns-board-col"><h4>${escapeHtml(status)} (${items.length})</h4>${cards}</div>`;
    })
    .join("");

  return `<section class="ns-card"><h3>${escapeHtml(title)}</h3><div class="ns-board">${columns}</div></section>`;
}

/** Compile a declarative screen spec against live `CompanyProduct` records into safe HTML. */
export function compileDeclarativeScreen(spec: DeclarativeScreenSpec, product: CompanyProduct): string {
  const sections: string[] = [];

  for (const widget of spec.widgets) {
    switch (widget.type) {
      case "kpi_row": {
        const cards = widget.items
          .map(
            (item) =>
              `<div class="ns-kpi"><div class="ns-kpi-label">${escapeHtml(item.label)}</div><div class="ns-kpi-val">${escapeHtml(item.value)}</div>${
                item.hint ? `<div class="ns-kpi-hint">${escapeHtml(item.hint)}</div>` : ""
              }</div>`,
          )
          .join("");
        sections.push(
          `<section>${widget.title ? `<h3>${escapeHtml(widget.title)}</h3>` : ""}<div class="ns-kpi-grid">${cards}</div></section>`,
        );
        break;
      }
      case "entity_table":
        sections.push(renderEntityTable(product, widget.entityKey, widget.title, widget.maxRows));
        break;
      case "status_board":
        sections.push(renderStatusBoard(product, widget.entityKey, widget.title));
        break;
      case "callout":
        sections.push(
          `<section class="ns-callout ns-callout-${escapeHtml(widget.tone)}"><h4>${escapeHtml(widget.heading)}</h4><p>${escapeHtml(widget.body)}</p></section>`,
        );
        break;
      case "checklist": {
        const items = widget.items
          .map(
            (it) =>
              `<li><span>${it.done ? "[x]" : "[ ]"}</span> ${escapeHtml(it.label)}</li>`,
          )
          .join("");
        sections.push(`<section class="ns-card"><h3>${escapeHtml(widget.title)}</h3><ul class="ns-list">${items}</ul></section>`);
        break;
      }
    }
  }

  return [
    `<div class="ns-screen" data-screen="${escapeHtml(spec.key)}">`,
    spec.subtitle ? `<p class="ns-subtitle">${escapeHtml(spec.subtitle)}</p>` : "",
    ...sections,
    "</div>",
  ]
    .filter(Boolean)
    .join("\n");
}

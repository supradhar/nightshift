import { promises as fs } from "node:fs";
import path from "node:path";
import { newId } from "@/lib/nightshift/ids";
import { generate } from "@/lib/nightshift/ai";
import type { Company } from "@/lib/nightshift/types";
import type { BuildTask, CompanyProduct, CustomScreen, SpecEntity, SpecField, SpecFieldType } from "./types";
import { productStore, appDir } from "./store";
import { addRecord, inferSpec } from "./spec";

const RESERVED = new Set(["app", "chat", "agents", "knowledge", "calendar", "insights", "sheet", "login", "x", "admin", "api"]);

function now() {
  return new Date().toISOString();
}

export function screenKey(title: string, existing: string[]) {
  const base =
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "")
      .slice(0, 28) || "capability";
  let key = RESERVED.has(base) ? `feat_${base}` : base;
  let n = 2;
  while (existing.includes(key)) {
    key = `${base.slice(0, 24)}_${n}`;
    n += 1;
  }
  return key;
}

export function sanitizeHtml(html: string) {
  let out = html.replace(/<script[\s\S]*?<\/script>/gi, "");
  out = out.replace(/<(iframe|object|embed|link|meta|form)[\s\S]*?<\/\1>/gi, "");
  out = out.replace(/<(iframe|object|embed|link|meta)[^>]*>/gi, "");
  out = out.replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  out = out.replace(/(href|src)\s*=\s*(['"])\s*javascript:[^'"]*\2/gi, '$1="#"');
  out = out.replace(/<style[\s\S]*?<\/style>/gi, "");
  return out.slice(0, 12_000);
}

export function expandScreenHtml(html: string, product: CompanyProduct) {
  let out = html;
  out = out.replace(/\{\{count:([a-z0-9_]+)\}\}/gi, (_, key: string) => String((product.tables[key] ?? []).length));
  out = out.replace(/\{\{metric:waitlist\}\}/gi, String(product.waitlist.length));
  out = out.replace(/\{\{metric:customers\}\}/gi, String(product.customers.length));
  out = out.replace(/\{\{table:([a-z0-9_]+)\}\}/gi, (_, key: string) => {
    const entity = product.spec?.entities.find((e) => e.key === key);
    const rows = product.tables[key] ?? [];
    if (!entity) return `<p class="text-sm opacity-70">No ${key} table yet.</p>`;
    const cols = entity.fields.slice(0, 6);
    const head = cols.map((c) => `<th class="px-2 py-1 text-left text-xs font-medium">${esc(c.label)}</th>`).join("");
    const body = rows
      .slice(0, 12)
      .map((r) => `<tr>${cols.map((c) => `<td class="px-2 py-1 text-sm border-t">${esc(r.fields[c.key] ?? "")}</td>`).join("")}</tr>`)
      .join("");
    return `<div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr>${head}</tr></thead><tbody>${body || `<tr><td class="px-2 py-3 text-sm opacity-70" colspan="${cols.length}">Empty.</td></tr>`}</tbody></table></div>`;
  });
  return out;
}

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function parseScreenJson(text: string): Record<string, unknown> | null {
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = (fence ? fence[1] : text).trim();
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(raw.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function coerceEntity(raw: unknown, fallbackKey: string): SpecEntity | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const e = raw as Partial<SpecEntity> & { fields?: Array<Partial<SpecField>> };
  const fields = (e.fields ?? [])
    .filter((f) => f && typeof f.key === "string")
    .slice(0, 8)
    .map((f) => {
      const type: SpecFieldType = f.type === "textarea" || f.type === "select" || f.type === "date" ? f.type : "text";
      return {
        key: String(f.key)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .slice(0, 24) || "field",
        label: String(f.label || f.key).slice(0, 40),
        type,
        options: Array.isArray(f.options) ? f.options.map(String).slice(0, 12) : undefined,
        required: Boolean(f.required),
      };
    });
  if (!fields.length) return undefined;
  const key =
    String(e.key || fallbackKey)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .slice(0, 24) || fallbackKey;
  if (RESERVED.has(key)) return undefined;
  return {
    key,
    singular: String(e.singular || key.replace(/s$/, "") || key).slice(0, 40),
    plural: String(e.plural || `${key}`).slice(0, 40),
    titleField: String(e.titleField || fields[0].key),
    statusField: e.statusField ? String(e.statusField) : undefined,
    filterField: e.filterField ? String(e.filterField) : undefined,
    printable: Boolean(e.printable),
    fields,
  };
}

function draftHtml(company: Company, task: BuildTask, product: CompanyProduct) {
  const entity = product.spec?.entities[0];
  const table = entity ? `{{table:${entity.key}}}` : "";
  return `<p>${esc(task.detail || company.idea).slice(0, 600)}</p>
<p class="mt-3 text-sm opacity-70">Shipped from research for ${esc(company.name)}. Live data below.</p>
<div class="mt-6">${table}</div>`;
}

function reactSource(screen: CustomScreen, company: Company) {
  return `/** Generated by Nightshift for ${company.name} — screen "${screen.title}" */
export const screen = {
  key: ${JSON.stringify(screen.key)},
  title: ${JSON.stringify(screen.title)},
  why: ${JSON.stringify(screen.why)},
};

export function ${jsIdent(screen.key)}Page() {
  return (
    <main>
      <h1>${screen.title.replace(/</g, "")}</h1>
      <div dangerouslySetInnerHTML={{ __html: ${JSON.stringify(screen.html)} }} />
    </main>
  );
}
`;
}

function jsIdent(key: string) {
  const s = key.replace(/[^a-zA-Z0-9_]/g, "_");
  return /^[a-zA-Z_]/.test(s) ? s : `screen_${s}`;
}

export async function writeScreenFiles(company: Company, product: CompanyProduct) {
  const dir = path.join(appDir(company.slug), "src", "screens");
  await fs.mkdir(dir, { recursive: true });
  for (const screen of product.screens ?? []) {
    await fs.writeFile(path.join(dir, `${screen.key}.html`), screen.html, "utf8");
    await fs.writeFile(path.join(dir, `${screen.key}.tsx`), reactSource(screen, company), "utf8");
  }
  const index = (product.screens ?? [])
    .map((s) => `- [${s.title}](${s.key}.html) — ${s.why}`)
    .join("\n");
  await fs.writeFile(
    path.join(appDir(company.slug), "src", "README.md"),
    `# ${company.name} source\n\nGenerated screens the Engineer shipped from research. Import these into your own Next.js app, or keep running them on Nightshift at \`/c/${company.slug}/app/x/<key>\`.\n\n${index || "_No custom screens yet._"}\n`,
    "utf8",
  );
}

export async function shipCustomScreen(company: Company, task: BuildTask, product: CompanyProduct): Promise<string> {
  const spec = product.spec ?? inferSpec(company);
  const sources = (product.researchSources ?? []).slice(0, 6).map((s) => `- ${s.title} (${s.url}): ${s.snippet.slice(0, 180)}`).join("\n");
  const existing = (product.screens ?? []).map((s) => s.key);
  const raw = await generate({
    system:
      "You are the founding engineer. Output JSON only for a NEW working product screen, specific to this idea and the live sources. No markdown commentary.",
    prompt: `Company: ${company.name}
Idea: ${company.idea.slice(0, 1200)}
Customer: ${company.targetCustomer || "the named customer"}
Existing entities: ${spec.entities.map((e) => `${e.key} (${e.fields.map((f) => f.key).join(", ")})`).join("; ") || "none"}
Existing custom screens: ${existing.join(", ") || "none"}
Task: ${task.title}
Detail: ${task.detail}
Sources:
${sources || "(none this cycle)"}

Return JSON:
{"key":"snake_case","title":"...","nav":"short","why":"one sentence citing a source if any","html":"<p>Use placeholders {{table:entityKey}} {{count:entityKey}} {{metric:waitlist}}</p>","entity":{"key":"optional_new_table","singular":"...","plural":"...","titleField":"...","fields":[{"key":"...","label":"...","type":"text|textarea|select|date","options":["..."],"required":true}]},"seed":[{"field":"value"}]}

Rules: html is a fragment, no scripts, no forms posting off-site. Only add entity if the task needs a NEW table. Keep html under 2500 characters. Placeholders must use existing or the new entity key.`,
    maxTokens: 1100,
    timeoutMs: 70_000,
    temperature: 0.4,
  });

  const parsed = raw ? parseScreenJson(raw) : null;
  const key = screenKey(String(parsed?.key || task.title), existing);
  const title = String(parsed?.title || task.title).slice(0, 80);
  const nav = String(parsed?.nav || title).slice(0, 24);
  const why = String(parsed?.why || task.detail).slice(0, 240);
  const html = sanitizeHtml(String(parsed?.html || draftHtml(company, task, product)));
  const entity = coerceEntity(parsed?.entity, `${key}_rows`);

  await productStore.update(company.slug, (p) => {
    p.screens ??= [];
    const screen: CustomScreen = { key, title, nav, why, html, taskId: task.id, createdAt: now() };
    const i = p.screens.findIndex((s) => s.key === key);
    if (i >= 0) p.screens[i] = screen;
    else p.screens.push(screen);
    if (entity && p.spec && !p.spec.entities.some((e) => e.key === entity.key)) {
      p.spec.entities.push(entity);
      p.tables[entity.key] ??= [];
    }
    p.events.unshift({ id: newId(), kind: "screen", detail: `Shipped screen: ${title}`, createdAt: now() });
  });

  if (entity) {
    const seeds = Array.isArray(parsed?.seed) ? parsed.seed.slice(0, 4) : [];
    if (!seeds.length) {
      const sample: Record<string, string> = {};
      for (const field of entity.fields) {
        if (field.key === entity.titleField) sample[field.key] = `${entity.singular} from research`;
        else if (field.type === "select" && field.options?.length) sample[field.key] = field.options[0];
        else if (field.type === "date") sample[field.key] = now().slice(0, 10);
        else sample[field.key] = field.label;
      }
      seeds.push(sample);
    }
    const fresh = await productStore.get(company.slug);
    if (fresh && !(fresh.tables[entity.key] ?? []).length) {
      for (const row of seeds) {
        if (!row || typeof row !== "object") continue;
        const fields: Record<string, string> = {};
        for (const [k, v] of Object.entries(row as Record<string, unknown>)) fields[k] = String(v ?? "");
        await addRecord(company.slug, entity.key, fields);
      }
    }
  }

  const fresh = (await productStore.get(company.slug))!;
  await writeScreenFiles(company, fresh);
  return `Shipped custom screen “${title}” at /c/${company.slug}/app/x/${key}.${entity ? ` New table: ${entity.plural}.` : ""}`;
}

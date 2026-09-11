import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { addRecord, entityByKey } from "@/lib/nightshift/product/spec";
import { hasFeature } from "@/lib/nightshift/product/features";
import { redirectTo } from "@/lib/base-url";
import type { SpecEntity } from "@/lib/nightshift/product/types";

export const dynamic = "force-dynamic";

function csvLit(v: string) {
  if (/[",\n]/.test(v)) return `"${v.replace(/"/g, '""')}"`;
  return v;
}

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) return new Response("Not found", { status: 404 });
  const product = await ensureProvisioned(company);
  if (!hasFeature(product, "csv_export") || !product.spec) return new Response("Not found", { status: 404 });
  const entityKey = new URL(req.url).searchParams.get("entity") || product.spec.entities[0]?.key || "";
  const entity = entityByKey(product.spec, entityKey);
  if (!entity) return new Response("Not found", { status: 404 });
  const rows = product.tables[entity.key] ?? [];
  const header = ["id", ...entity.fields.map((f) => f.key)].join(",");
  const lines = rows.map((r) => [r.id, ...entity.fields.map((f) => csvLit(r.fields[f.key] ?? ""))].join(","));
  return new Response([header, ...lines].join("\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${entity.key}.csv"`,
    },
  });
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

function mapHeader(header: string, entity: SpecEntity) {
  const h = header.trim().toLowerCase().replace(/[^a-z0-9]+/g, "_");
  if (h === "id") return undefined;
  return entity.fields.find((f) => f.key === h || f.label.toLowerCase().replace(/[^a-z0-9]+/g, "_") === h)?.key;
}

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) return redirectTo("/nightshift");
  const product = await ensureProvisioned(company);
  if (!hasFeature(product, "csv_import") || !product.spec) return redirectTo(`/c/${slug}/app`);
  const fd = await req.formData();
  const entityKey = String(fd.get("entity") ?? "");
  const entity = entityByKey(product.spec, entityKey);
  const back = `/c/${slug}/app/${encodeURIComponent(entityKey)}`;
  if (!entity) return redirectTo(`/c/${slug}/app`);
  const raw = String(fd.get("csv") ?? "").trim();
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return redirectTo(`${back}?error=csv`);
  const headers = splitCsvLine(lines[0]);
  const keys = headers.map((h) => mapHeader(h, entity));
  if (!keys.some(Boolean)) return redirectTo(`${back}?error=csv`);
  let n = 0;
  for (const line of lines.slice(1, 101)) {
    const cols = splitCsvLine(line);
    const fields: Record<string, string> = {};
    keys.forEach((key, i) => {
      if (key) fields[key] = (cols[i] ?? "").slice(0, 800);
    });
    const row = await addRecord(slug, entity.key, fields);
    if (!("error" in row)) n += 1;
  }
  return redirectTo(n ? back : `${back}?error=csv`);
}

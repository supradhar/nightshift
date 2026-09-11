import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { addRecord, entityByKey, removeRecord, updateRecord } from "@/lib/nightshift/product/spec";
import { hasFeature } from "@/lib/nightshift/product/features";
import { productStore } from "@/lib/nightshift/product/store";
import { redirectTo } from "@/lib/base-url";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) return redirectTo("/nightshift");
  const product = await ensureProvisioned(company);
  const spec = product.spec;
  const fd = await req.formData();
  const entityKey = String(fd.get("entity") ?? "");
  const entity = spec ? entityByKey(spec, entityKey) : undefined;
  const action = String(fd.get("action") ?? "create");
  const id = String(fd.get("id") ?? "");
  const back = String(fd.get("next") ?? `/c/${slug}/app/${encodeURIComponent(entityKey)}`);

  if (!entity) return redirectTo(`/c/${slug}/app`);

  if (action === "delete" && id) {
    await removeRecord(slug, entity.key, id);
    return redirectTo(back);
  }

  if (action === "bulk") {
    if (!hasFeature(product, "bulk") || !entity.statusField) return redirectTo(back);
    const status = String(fd.get(entity.statusField) ?? "").trim();
    const allowed = entity.fields.find((f) => f.key === entity.statusField)?.options ?? [];
    if (!status || (allowed.length && !allowed.includes(status))) return redirectTo(back);
    const filter = String(fd.get("filter") ?? "");
    await productStore.update(slug, (p) => {
      for (const row of p.tables[entity.key] ?? []) {
        if (filter && row.fields[entity.filterField ?? ""] !== filter) continue;
        row.fields[entity.statusField!] = status;
        row.updatedAt = new Date().toISOString();
      }
    });
    return redirectTo(back);
  }

  const fields: Record<string, string> = {};
  for (const field of entity.fields) {
    fields[field.key] = String(fd.get(field.key) ?? "").trim().slice(0, field.type === "textarea" ? 800 : 160);
  }

  if (action === "update" && id) {
    await updateRecord(slug, entity.key, id, fields);
    return redirectTo(back);
  }

  const row = await addRecord(slug, entity.key, fields);
  if ("error" in row) return redirectTo(`${back}?error=title`);
  return redirectTo(back);
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { getProductCustomer } from "@/lib/nightshift/product/auth";
import { entityByKey, recordTitle } from "@/lib/nightshift/product/spec";
import { hasFeature } from "@/lib/nightshift/product/features";
import { ProductAppShell } from "@/components/nightshift/product-app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string; entity: string }> }): Promise<Metadata> {
  const { slug, entity } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  return { title: company ? `${entity} · ${company.name}` : "Product" };
}

export default async function EntityPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; entity: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug, entity: entityKey } = await params;
  const sp = await searchParams;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) notFound();
  const product = await ensureProvisioned(company);
  const spec = product.spec;
  if (!spec) notFound();
  const entity = entityByKey(spec, entityKey);
  if (!entity) notFound();
  const customer = await getProductCustomer(slug);
  const filter = typeof sp.filter === "string" ? sp.filter : "";
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const rows = (product.tables[entity.key] ?? []).filter((r) => {
    if (filter && r.fields[entity.filterField ?? ""] !== filter) return false;
    if (q) {
      const blob = `${recordTitle(entity, r)} ${Object.values(r.fields).join(" ")}`.toLowerCase();
      if (!blob.includes(q)) return false;
    }
    return true;
  });
  const chips = entity.filterField
    ? [...new Set((product.tables[entity.key] ?? []).map((r) => r.fields[entity.filterField!]).filter(Boolean))]
    : [];
  const action = `/api/c/${company.slug}/records`;

  return (
    <ProductAppShell company={company} product={product} customer={customer} title={entity.plural.charAt(0).toUpperCase() + entity.plural.slice(1)}>
      <p className="mt-2 text-sm text-muted-foreground">
        {entity.plural.charAt(0).toUpperCase() + entity.plural.slice(1)} are a first-class part of {spec.productTitle}. Add, filter and update them here.
      </p>
      {sp.error === "title" && (
        <Alert className="mt-6" variant="destructive">
          <AlertTitle>Could not save</AlertTitle>
          <AlertDescription>Give it a name.</AlertDescription>
        </Alert>
      )}
      {sp.error === "csv" && (
        <Alert className="mt-6" variant="destructive">
          <AlertTitle>Could not import</AlertTitle>
          <AlertDescription>Use a header row that matches field names, then one record per line.</AlertDescription>
        </Alert>
      )}

      {hasFeature(product, "search") ? (
        <form className="mt-6 flex max-w-md gap-2" action={`/c/${company.slug}/app/${entity.key}`} method="get">
          {filter ? <input type="hidden" name="filter" value={filter} /> : null}
          <Input name="q" defaultValue={q} placeholder={`Search ${entity.plural}`} />
          <Button type="submit" variant="outline">
            Search
          </Button>
        </form>
      ) : null}

      {hasFeature(product, "csv_export") ? (
        <p className="mt-4 text-sm">
          <a className="underline-offset-4 hover:underline" href={`/api/c/${company.slug}/csv?entity=${entity.key}`}>
            Download CSV
          </a>
        </p>
      ) : null}

      {hasFeature(product, "bulk") && entity.statusField && entity.fields.find((f) => f.key === entity.statusField)?.options ? (
        <form action={action} method="post" className="mt-4 flex flex-wrap items-end gap-2">
          <input type="hidden" name="action" value="bulk" />
          <input type="hidden" name="entity" value={entity.key} />
          {filter ? <input type="hidden" name="filter" value={filter} /> : null}
          <input type="hidden" name="next" value={`/c/${company.slug}/app/${entity.key}${filter ? `?filter=${encodeURIComponent(filter)}` : ""}`} />
          <div className="grid gap-1">
            <Label htmlFor="bulk-status">Bulk status</Label>
            <select
              id="bulk-status"
              name={entity.statusField}
              className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm"
            >
              {entity.fields
                .find((f) => f.key === entity.statusField)!
                .options!.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
            </select>
          </div>
          <Button type="submit" variant="outline">
            Update {filter ? "this filter" : "all"}
          </Button>
        </form>
      ) : null}

      {chips.length ? (
        <nav className="mt-6 flex flex-wrap gap-2 text-sm">
          <Link
            href={`/c/${company.slug}/app/${entity.key}`}
            className={!filter ? "rounded-full bg-foreground px-3 py-1 text-background" : "rounded-full border border-border px-3 py-1"}
          >
            All
          </Link>
          {chips.map((c) => (
            <Link
              key={c}
              href={`/c/${company.slug}/app/${entity.key}?filter=${encodeURIComponent(c)}`}
              className={
                filter === c ? "rounded-full bg-foreground px-3 py-1 text-background" : "rounded-full border border-border px-3 py-1"
              }
            >
              {c}
            </Link>
          ))}
        </nav>
      ) : null}

      <ul className="mt-6 grid gap-3">
        {!rows.length && <li className="rounded-2xl border border-dashed border-border px-5 py-10 text-sm text-muted-foreground">Nothing in this view yet.</li>}
        {rows.map((row) => (
          <li key={row.id} className="rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium">{recordTitle(entity, row)}</p>
                  {entity.statusField && row.fields[entity.statusField] ? <Badge variant="secondary">{row.fields[entity.statusField]}</Badge> : null}
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {entity.fields
                    .filter((f) => f.key !== entity.titleField && row.fields[f.key])
                    .map((f) => `${f.label}: ${row.fields[f.key]}`)
                    .join(" · ")}
                </p>
              </div>
              <form action={action} method="post">
                <input type="hidden" name="action" value="delete" />
                <input type="hidden" name="entity" value={entity.key} />
                <input type="hidden" name="id" value={row.id} />
                <input type="hidden" name="next" value={`/c/${company.slug}/app/${entity.key}`} />
                <Button type="submit" size="sm" variant="outline">
                  Remove
                </Button>
              </form>
            </div>
            {entity.statusField && entity.fields.find((f) => f.key === entity.statusField)?.options ? (
              <form action={action} method="post" className="mt-3 flex flex-wrap gap-2">
                <input type="hidden" name="action" value="update" />
                <input type="hidden" name="entity" value={entity.key} />
                <input type="hidden" name="id" value={row.id} />
                <input type="hidden" name="next" value={`/c/${company.slug}/app/${entity.key}`} />
                {entity.fields.map((f) =>
                  f.key === entity.statusField ? null : <input key={f.key} type="hidden" name={f.key} value={row.fields[f.key] ?? ""} />,
                )}
                {entity.fields
                  .find((f) => f.key === entity.statusField)!
                  .options!.map((opt) => (
                    <Button key={opt} type="submit" size="sm" variant={row.fields[entity.statusField!] === opt ? "default" : "outline"} name={entity.statusField} value={opt}>
                      {opt}
                    </Button>
                  ))}
              </form>
            ) : null}
          </li>
        ))}
      </ul>

      <form action={action} method="post" className="mt-10 grid gap-3 rounded-2xl border border-border bg-card p-5">
        <input type="hidden" name="action" value="create" />
        <input type="hidden" name="entity" value={entity.key} />
        <p className="font-medium">Add {entity.singular}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {entity.fields.map((f) => (
            <div key={f.key} className={f.type === "textarea" ? "grid gap-2 sm:col-span-2" : "grid gap-2"}>
              <Label htmlFor={f.key}>{f.label}</Label>
              {f.type === "textarea" ? (
                <Textarea id={f.key} name={f.key} rows={3} maxLength={800} />
              ) : f.type === "select" && f.options ? (
                <select id={f.key} name={f.key} className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm">
                  {f.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : (
                <Input id={f.key} name={f.key} required={f.required} maxLength={160} type={f.type === "date" ? "date" : "text"} />
              )}
            </div>
          ))}
        </div>
        <div>
          <Button type="submit">Add {entity.singular}</Button>
        </div>
      </form>

      {hasFeature(product, "csv_import") ? (
        <form action={`/api/c/${company.slug}/csv`} method="post" className="mt-10 grid gap-3 rounded-2xl border border-border bg-card p-5">
          <input type="hidden" name="entity" value={entity.key} />
          <p className="font-medium">Import CSV</p>
          <p className="text-sm text-muted-foreground">
            First line is headers ({entity.fields.map((f) => f.key).join(", ")}). Up to 100 rows.
          </p>
          <Textarea name="csv" required rows={6} placeholder={`${entity.fields.map((f) => f.key).join(",")}\n...`} />
          <div>
            <Button type="submit" variant="outline">
              Import
            </Button>
          </div>
        </form>
      ) : null}
    </ProductAppShell>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { workCopy } from "@/lib/nightshift/product/work";
import { ProductShell } from "@/components/nightshift/product-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) return { title: "Product" };
  const copy = workCopy(company.idea, company.name);
  return { title: `${copy.productTitle} · ${company.name}` };
}

export default async function ProductAppPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) notFound();
  const product = await ensureProvisioned(company);
  const copy = workCopy(company.idea, company.name);
  const view = typeof sp.view === "string" ? sp.view : "all";
  const labelFilter = typeof sp.label === "string" ? sp.label : "";
  const action = `/api/c/${company.slug}/work`;
  const labels = [...new Set(product.workItems.map((w) => w.label).filter(Boolean))] as string[];
  const openCount = product.workItems.filter((w) => w.status === "open").length;
  const doneCount = product.workItems.filter((w) => w.status === "done").length;

  const items = product.workItems.filter((w) => {
    if (view === "open" && w.status !== "open") return false;
    if (view === "done" && w.status !== "done") return false;
    if (labelFilter && w.label !== labelFilter) return false;
    return true;
  });

  const href = (next: { view?: string; label?: string }) => {
    const q = new URLSearchParams();
    const v = next.view ?? view;
    const l = next.label === undefined ? labelFilter : next.label;
    if (v && v !== "all") q.set("view", v);
    if (l) q.set("label", l);
    const s = q.toString();
    return `/c/${company.slug}/app${s ? `?${s}` : ""}`;
  };

  return (
    <ProductShell company={company} product={product} title={copy.productTitle} wide>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Badge>Live</Badge>
        <span className="text-sm text-muted-foreground">
          {company.name} · {copy.plural} board
        </span>
      </div>
      <p className="mt-3 max-w-2xl text-muted-foreground">{copy.productBlurb}</p>

      {sp.error === "title" && (
        <Alert className="mt-6" variant="destructive">
          <AlertTitle>Could not add that</AlertTitle>
          <AlertDescription>Give the {copy.singular} a name.</AlertDescription>
        </Alert>
      )}

      <dl className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card label={copy.openNoun} value={String(openCount)} />
        <Card label={copy.doneNoun} value={String(doneCount)} />
        <Card label={`Total ${copy.plural}`} value={String(product.workItems.length)} />
      </dl>

      <nav className="mt-8 flex flex-wrap gap-2 text-sm">
        <FilterChip href={href({ view: "all", label: "" })} active={view === "all" && !labelFilter}>
          All
        </FilterChip>
        <FilterChip href={href({ view: "open", label: "" })} active={view === "open" && !labelFilter}>
          {copy.openNoun}
        </FilterChip>
        <FilterChip href={href({ view: "done", label: "" })} active={view === "done" && !labelFilter}>
          {copy.doneNoun}
        </FilterChip>
        {labels.map((label) => (
          <FilterChip key={label} href={href({ view: "all", label })} active={labelFilter === label}>
            {label}
          </FilterChip>
        ))}
      </nav>

      <ul className="mt-6 grid gap-3">
        {!items.length && <li className="rounded-2xl border border-dashed border-border px-5 py-10 text-sm text-muted-foreground">{copy.empty}</li>}
        {items.map((w) => (
          <li key={w.id} className="rounded-2xl border border-border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className={w.status === "done" ? "font-medium text-muted-foreground line-through" : "font-medium"}>{w.title}</p>
                  {w.label ? <Badge variant="secondary">{w.label}</Badge> : null}
                  {w.status === "done" ? <Badge variant="secondary">{copy.doneNoun}</Badge> : null}
                </div>
                {w.detail ? <p className="mt-2 text-sm text-muted-foreground">{w.detail}</p> : null}
              </div>
              <div className="flex shrink-0 gap-2">
                {w.status === "open" ? (
                  <form action={action} method="post">
                    <input type="hidden" name="action" value="done" />
                    <input type="hidden" name="id" value={w.id} />
                    <Button type="submit" size="sm">
                      Resolve
                    </Button>
                  </form>
                ) : (
                  <form action={action} method="post">
                    <input type="hidden" name="action" value="reopen" />
                    <input type="hidden" name="id" value={w.id} />
                    <Button type="submit" size="sm" variant="ghost">
                      Reopen
                    </Button>
                  </form>
                )}
                <form action={action} method="post">
                  <input type="hidden" name="action" value="delete" />
                  <input type="hidden" name="id" value={w.id} />
                  <Button type="submit" size="sm" variant="outline">
                    Remove
                  </Button>
                </form>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <form action={action} method="post" className="mt-10 grid gap-3 rounded-2xl border border-border bg-card p-5">
        <input type="hidden" name="action" value="create" />
        <p className="font-medium">{copy.add}</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="title">{copy.titleLabel}</Label>
            <Input id="title" name="title" required maxLength={120} placeholder={copy.titlePlaceholder} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="label">{copy.labelLabel}</Label>
            <Input id="label" name="label" maxLength={40} placeholder={copy.labelPlaceholder} />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="detail">{copy.detailLabel}</Label>
          <Textarea id="detail" name="detail" rows={3} maxLength={800} placeholder={copy.detailPlaceholder} />
        </div>
        <div>
          <Button type="submit">{copy.add}</Button>
        </div>
      </form>

      <p className="mt-8 text-sm text-muted-foreground">
        Marketing site is{" "}
        <Link href={`/c/${company.slug}`} className="font-medium text-foreground underline-offset-4 hover:underline">
          /c/{company.slug}
        </Link>
        . Checkout is ${((product.plan.priceCents ?? 0) / 100).toFixed(0)}/month.
      </p>
    </ProductShell>
  );
}

function Card({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card px-4 py-4">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold tracking-tight">{value}</dd>
    </div>
  );
}

function FilterChip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={
        active
          ? "rounded-full bg-foreground px-3 py-1 text-background"
          : "rounded-full border border-border px-3 py-1 text-muted-foreground hover:text-foreground"
      }
    >
      {children}
    </Link>
  );
}

import Link from "next/link";
import { DatabaseIcon, DownloadIcon, ExternalLinkIcon, HeartPulseIcon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { connectionsFor, mailDeliveryMode } from "@/lib/nightshift/deliver";
import { ensureProvisioned, stackHealth, stackResources, recordHealth } from "@/lib/nightshift/product/provision";
import { productStore } from "@/lib/nightshift/product/store";
import { productPaymentsMode } from "@/lib/nightshift/product/checkout";
import { relativeTime } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateProductPlan } from "@/lib/nightshift/product/actions";

export const dynamic = "force-dynamic";

export default async function StackPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company } = await loadOwnedCompany(slug);
  const product = await ensureProvisioned(company);
  const mail = mailDeliveryMode(await connectionsFor(company.userId));
  const landing = (await productStore.readLanding(slug)) || company.websiteHtml || "";
  const health = stackHealth(company, product, landing);
  await recordHealth(slug, health);
  const resources = stackResources(company, product, mail);
  const mode = productPaymentsMode();
  const paid = product.orders.filter((o) => o.status === "paid" || o.status === "mock_paid");

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">Company stack</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            The Polsia move is to provision everything and ask nothing: a database, a hosted site, payments, email identity and
            a repo the moment you name the company. Nightshift does that here, on this server, and you can export the whole
            product. We do not take 20% of your revenue and we do not hold your domain hostage.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" render={<a href={`/c/${company.slug}/app`} target="_blank" rel="noreferrer noopener" />}>
            <ExternalLinkIcon data-icon="inline-start" />
            Open dashboard
          </Button>
          <Button variant="outline" render={<a href={`/c/${company.slug}`} target="_blank" rel="noreferrer noopener" />}>
            <ExternalLinkIcon data-icon="inline-start" />
            Open site
          </Button>
          <Button render={<a href={`/api/c/${company.slug}/export`} />}>
            <DownloadIcon data-icon="inline-start" />
            Download repo ZIP
          </Button>
        </div>
      </div>

      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center gap-3">
          <HeartPulseIcon className="size-4 text-muted-foreground" />
          <h3 className="font-semibold">Deploy checkpoint</h3>
          <Badge variant={health.ok ? "default" : "destructive"}>{health.ok ? "Healthy" : "Failed"}</Badge>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          After the Engineer publishes, Nightshift writes files, migrates the company database, and checks this endpoint. A
          task is not marked done if the site cannot take a waitlist signup.
          {health.reason ? ` Current issue: ${health.reason}.` : ""}
        </p>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-4">
          <Metric label="Waitlist" value={String(health.waitlist)} />
          <Metric label="Customers" value={String(health.customers)} />
          <Metric label="Paid orders" value={String(paid.length)} />
          <Metric label="Site size" value={`${(health.siteBytes / 1024).toFixed(1)} KB`} />
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">
          Last check {product.lastHealthAt ? relativeTime(product.lastHealthAt) : "just now"} · payments {mode === "stripe" ? "Stripe" : "mock"}
        </p>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h3 className="font-semibold">Provisioned resources</h3>
        <ul className="mt-4 divide-y divide-border">
          {resources.map((r) => (
            <li key={r.key} className="flex flex-wrap items-start gap-3 py-4 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium">{r.name}</p>
                  <span className="text-xs text-muted-foreground">{r.provider}</span>
                  <Badge variant={r.status === "live" ? "default" : r.status === "ready" ? "secondary" : "outline"}>
                    {r.status === "needs_you" ? "Needs you" : r.status}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{r.detail}</p>
              </div>
              {r.href && (
                <Button size="sm" variant="ghost" render={<a href={r.href} target={r.href.startsWith("/api/") ? undefined : "_blank"} rel="noreferrer noopener" />}>
                  Open
                </Button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h3 className="font-semibold">Product spec</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {product.spec?.productTitle ?? company.name} — {product.spec?.oneLiner ?? company.idea}
        </p>
        {product.brand ? (
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
            {(["primary", "ink", "paper", "accent"] as const).map((k) => (
              <span key={k} className="inline-flex items-center gap-2">
                <span className="size-5 rounded-full border border-border" style={{ background: product.brand![k] }} />
                {k}
              </span>
            ))}
            <span className="text-muted-foreground">{product.brand.font.split(",")[0]}</span>
          </div>
        ) : null}
        <ul className="mt-4 grid gap-2 text-sm">
          {(product.spec?.entities ?? []).map((e) => (
            <li key={e.key}>
              <a className="font-medium underline-offset-4 hover:underline" href={`/c/${company.slug}/app/${e.key}`}>
                {e.plural}
              </a>
              <span className="text-muted-foreground"> — {e.fields.map((f) => f.key).join(", ")}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h3 className="font-semibold">Build backlog</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Research fetches live web sources, then queues custom screens and catalog modules. The Engineer writes the
          screen (and optional table) into the company repo. When the list is empty, Nightshift refills it.
        </p>
        <ul className="mt-4 divide-y divide-border text-sm">
          {!product.buildTasks.length && <li className="py-6 text-muted-foreground">Plan will appear on the next provision.</li>}
          {product.buildTasks.map((t) => (
            <li key={t.id} className="flex flex-wrap items-start gap-3 py-3">
              <Badge variant={t.status === "done" ? "secondary" : "default"}>{t.status}</Badge>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{t.title}</p>
                <p className="text-muted-foreground">{t.note || t.detail}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="text-xs text-muted-foreground">{t.area}</span>
                {t.feature ? <Badge variant="outline">{t.feature}</Badge> : null}
                {t.custom ? <Badge variant="outline">custom</Badge> : null}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h3 className="font-semibold">Live research sources</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Pages Market Research and Competitors fetched this cycle. Agents are told not to invent URLs beyond this list.
        </p>
        <ul className="mt-4 divide-y divide-border text-sm">
          {!(product.researchSources ?? []).length && (
            <li className="py-6 text-muted-foreground">No fetch yet. Run Research or wait for the next cycle.</li>
          )}
          {(product.researchSources ?? []).slice(0, 12).map((s) => (
            <li key={s.url} className="py-3">
              <a href={s.url} className="font-medium underline-offset-4 hover:underline" target="_blank" rel="noreferrer">
                {s.title}
              </a>
              <p className="mt-1 text-muted-foreground">{s.snippet.slice(0, 220)}</p>
            </li>
          ))}
        </ul>
      </section>

      {(product.screens ?? []).length ? (
        <section className="rounded-2xl border border-border bg-card p-5">
          <h3 className="font-semibold">Custom screens</h3>
          <p className="mt-1 text-sm text-muted-foreground">Code the Engineer wrote from research. Also in the downloadable repo under src/screens.</p>
          <ul className="mt-4 grid gap-2 text-sm">
            {product.screens.map((s) => (
              <li key={s.key}>
                <a className="font-medium underline-offset-4 hover:underline" href={`/c/${company.slug}/app/x/${s.key}`}>
                  {s.title}
                </a>
                <span className="text-muted-foreground"> — {s.why}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="rounded-2xl border border-border bg-card p-5">
        <h3 className="font-semibold">Customer plan</h3>
        <p className="mt-1 text-sm text-muted-foreground">This is what checkout charges. Agents do not invent a new price each cycle.</p>
        <form action={updateProductPlan} className="mt-4 grid max-w-lg gap-4 sm:grid-cols-2">
          <input type="hidden" name="id" value={company.id} />
          <div className="grid gap-2">
            <Label htmlFor="planName">Plan name</Label>
            <Input id="planName" name="planName" defaultValue={product.plan.name} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="price">Price (USD / month)</Label>
            <Input id="price" name="price" type="number" min="1" step="1" defaultValue={String(product.plan.priceCents / 100)} />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit">Save plan</Button>
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        <div className="flex items-center gap-2">
          <DatabaseIcon className="size-4 text-muted-foreground" />
          <h3 className="font-semibold">Customers</h3>
        </div>
        <div className="mt-4 grid gap-8 lg:grid-cols-2">
          <div>
            <h4 className="text-sm font-medium">Waitlist</h4>
            <ul className="mt-2 max-h-64 divide-y divide-border overflow-y-auto text-sm">
              {!product.waitlist.length && <li className="py-6 text-muted-foreground">Empty. Share /c/{company.slug}.</li>}
              {product.waitlist.map((w) => (
                <li key={w.id} className="py-2">
                  <p className="truncate font-medium">{w.name || w.email}</p>
                  <p className="text-xs text-muted-foreground">{w.email}</p>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-medium">Orders</h4>
            <ul className="mt-2 max-h-64 divide-y divide-border overflow-y-auto text-sm">
              {!product.orders.length && <li className="py-6 text-muted-foreground">No checkout yet.</li>}
              {product.orders.map((o) => (
                <li key={o.id} className="flex items-center gap-2 py-2">
                  <span className="min-w-0 flex-1 truncate">{o.email}</span>
                  <Badge variant="secondary">{o.status}</Badge>
                  <span>${(o.amountCents / 100).toFixed(2)}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="mt-4 text-sm">
          <Link href={`/c/${company.slug}/admin`} className="underline-offset-4 hover:underline">
            Public-looking admin portal (still requires your login)
          </Link>
        </p>
      </section>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-lg font-semibold">{value}</dd>
    </div>
  );
}

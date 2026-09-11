import Link from "next/link";
import type { Company } from "@/lib/nightshift/types";
import type { CompanyProduct, ProductCustomer } from "@/lib/nightshift/product/types";
import { hasFeature } from "@/lib/nightshift/product/features";
import { brandCssVars, inferBrand } from "@/lib/nightshift/product/brand";

export function ProductAppShell({
  company,
  product,
  customer,
  title,
  children,
}: {
  company: Company;
  product: CompanyProduct;
  customer?: ProductCustomer | null;
  title: string;
  children: React.ReactNode;
}) {
  const spec = product.spec;
  const printable = spec?.entities.some((e) => e.printable);
  const brand = product.brand ?? inferBrand(company);
  return (
    <div
      className="min-h-screen text-foreground"
      style={{
        ...brandCssVars(brand),
        background: brand.paper,
        color: brand.ink,
        fontFamily: brand.font,
      }}
    >
      <header className="border-b print:hidden" style={{ borderColor: `${brand.ink}22` }}>
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-3 px-4">
          <Link href={`/c/${company.slug}/app`} className="font-semibold tracking-tight">
            {company.name}
          </Link>
          <nav className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm" style={{ color: `${brand.ink}99` }}>
            <Link href={`/c/${company.slug}/app`} className="hover:opacity-100" style={{ color: brand.ink }}>
              Home
            </Link>
            {spec?.entities.map((e) => (
              <Link key={e.key} href={`/c/${company.slug}/app/${e.key}`} className="capitalize hover:opacity-80">
                {e.plural}
              </Link>
            ))}
            {hasFeature(product, "chat") ? (
              <Link href={`/c/${company.slug}/app/chat`} className="hover:opacity-80">
                Chat
              </Link>
            ) : null}
            {hasFeature(product, "agents") ? (
              <Link href={`/c/${company.slug}/app/agents`} className="hover:opacity-80">
                Agents
              </Link>
            ) : null}
            {hasFeature(product, "knowledge") ? (
              <Link href={`/c/${company.slug}/app/knowledge`} className="hover:opacity-80">
                Knowledge
              </Link>
            ) : null}
            {hasFeature(product, "calendar") ? (
              <Link href={`/c/${company.slug}/app/calendar`} className="hover:opacity-80">
                Calendar
              </Link>
            ) : null}
            {hasFeature(product, "analytics") ? (
              <Link href={`/c/${company.slug}/app/insights`} className="hover:opacity-80">
                Insights
              </Link>
            ) : null}
            {(product.screens ?? []).slice(0, 8).map((s) => (
              <Link key={s.key} href={`/c/${company.slug}/app/x/${s.key}`} className="hover:opacity-80">
                {s.nav || s.title}
              </Link>
            ))}
            {printable ? (
              <Link href={`/c/${company.slug}/app/sheet`} className="hover:opacity-80">
                Print
              </Link>
            ) : null}
            <Link href={`/c/${company.slug}`} className="hover:opacity-80">
              Site
            </Link>
            {customer ? (
              <form action={`/api/c/${company.slug}/session`} method="post">
                <input type="hidden" name="action" value="logout" />
                <button type="submit" className="hover:opacity-80">
                  Sign out
                </button>
              </form>
            ) : (
              <Link href={`/c/${company.slug}/login`} className="hover:opacity-80">
                Sign in
              </Link>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-5xl px-4 py-10">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {children}
      </main>
      <footer className="border-t py-8 text-center text-xs print:hidden" style={{ borderColor: `${brand.ink}22`, color: `${brand.ink}88` }}>
        {company.name} · live product · you own the data
      </footer>
    </div>
  );
}

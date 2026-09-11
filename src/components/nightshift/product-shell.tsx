import Link from "next/link";
import type { Company } from "@/lib/nightshift/types";
import type { CompanyProduct } from "@/lib/nightshift/product/types";
import { brandCssVars, inferBrand } from "@/lib/nightshift/product/brand";

export function ProductShell({
  company,
  product,
  title,
  children,
  wide,
}: {
  company: Company;
  product?: CompanyProduct;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const width = wide ? "max-w-4xl" : "max-w-3xl";
  const brand = product?.brand ?? inferBrand(company);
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
      <header className="border-b" style={{ borderColor: `${brand.ink}22` }}>
        <div className={`mx-auto flex h-14 w-full ${width} items-center justify-between px-4`}>
          <Link href={`/c/${company.slug}`} className="font-semibold tracking-tight">
            {company.name}
          </Link>
          <nav className="flex items-center gap-4 text-sm" style={{ color: `${brand.ink}99` }}>
            <Link href={`/c/${company.slug}`} className="hover:opacity-80">
              Site
            </Link>
            <Link href={`/c/${company.slug}/app`} className="hover:opacity-80">
              Dashboard
            </Link>
            <Link href={`/c/${company.slug}/login`} className="hover:opacity-80">
              Sign in
            </Link>
            <Link href={`/c/${company.slug}/checkout`} className="hover:opacity-80">
              {product ? `$${(product.plan.priceCents / 100).toFixed(0)}/mo` : "Pricing"}
            </Link>
          </nav>
        </div>
      </header>
      <main className={`mx-auto w-full ${width} px-4 py-12`}>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {children}
      </main>
      <footer className="border-t py-8 text-center text-xs" style={{ borderColor: `${brand.ink}22`, color: `${brand.ink}88` }}>
        {company.name} · product hosted by Nightshift · you own the data
      </footer>
    </div>
  );
}

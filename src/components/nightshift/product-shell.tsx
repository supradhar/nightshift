import Link from "next/link";
import type { Company } from "@/lib/nightshift/types";
import type { CompanyProduct } from "@/lib/nightshift/product/types";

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
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className={`mx-auto flex h-14 w-full ${width} items-center justify-between px-4`}>
          <Link href={`/c/${company.slug}`} className="font-semibold tracking-tight">
            {company.name}
          </Link>
          <nav className="flex items-center gap-4 text-sm text-muted-foreground">
            <Link href={`/c/${company.slug}`} className="hover:text-foreground">
              Site
            </Link>
            <Link href={`/c/${company.slug}/app`} className="hover:text-foreground">
              Dashboard
            </Link>
            <Link href={`/c/${company.slug}/checkout`} className="hover:text-foreground">
              {product ? `$${(product.plan.priceCents / 100).toFixed(0)}/mo` : "Pricing"}
            </Link>
          </nav>
        </div>
      </header>
      <main className={`mx-auto w-full ${width} px-4 py-12`}>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {children}
      </main>
      <footer className="border-t border-border py-8 text-center text-xs text-muted-foreground">
        {company.name} · product hosted by Nightshift · you own the data
      </footer>
    </div>
  );
}

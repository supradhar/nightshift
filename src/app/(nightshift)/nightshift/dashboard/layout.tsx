import Link from "next/link";
import { Building2Icon, CreditCardIcon, LogOutIcon } from "lucide-react";
import { logout } from "@/lib/reviews/actions";
import { requireNightshiftUser } from "@/lib/nightshift/page-helpers";
import { creditState } from "@/lib/nightshift/runner";
import { NightshiftBrand } from "@/components/nightshift/brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default async function NightshiftDashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await requireNightshiftUser();
  const credits = await creditState(user.id);

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-4 px-4 md:px-6">
          <NightshiftBrand href="/nightshift/dashboard" />
          <nav className="ml-4 hidden items-center gap-1 sm:flex">
            <Button variant="ghost" size="sm" render={<Link href="/nightshift/dashboard" />}>
              <Building2Icon data-icon="inline-start" />
              Companies
            </Button>
            <Button variant="ghost" size="sm" render={<Link href="/nightshift/dashboard/billing" />}>
              <CreditCardIcon data-icon="inline-start" />
              Plan &amp; credits
            </Button>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/nightshift/dashboard/billing" className="hidden sm:block">
              <Badge variant="secondary">
                {credits.unlimited ? "Owner · unlimited" : `${credits.tier.name} · ${credits.remaining} credit${credits.remaining === 1 ? "" : "s"} left`}
              </Badge>
            </Link>
            <span className="hidden max-w-48 truncate text-sm text-muted-foreground md:inline">{user.email}</span>
            <form action={logout}>
              <Button variant="ghost" size="sm" type="submit" aria-label="Log out">
                <LogOutIcon />
                <span className="hidden sm:inline">Log out</span>
              </Button>
            </form>
          </div>
        </div>
        <nav className="flex border-t border-border sm:hidden">
          <Link href="/nightshift/dashboard" className="flex-1 py-2 text-center text-sm font-medium">
            Companies
          </Link>
          <Link href="/nightshift/dashboard/billing" className="flex-1 py-2 text-center text-sm font-medium">
            Plan &amp; credits
          </Link>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 md:px-6 md:py-8">{children}</main>
    </div>
  );
}

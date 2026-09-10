import Link from "next/link";
import { redirect } from "next/navigation";
import { CreditCardIcon, LogOutIcon, MapPinIcon } from "lucide-react";
import { getCurrentUser } from "@/lib/reviews/auth";
import { logout } from "@/lib/reviews/actions";
import { Brand } from "@/components/reviews/brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/dashboard");

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-4 px-4 md:px-6">
          <Brand href="/dashboard" />
          <nav className="ml-4 hidden items-center gap-1 sm:flex">
            <Button variant="ghost" size="sm" render={<Link href="/dashboard" />}>
              <MapPinIcon data-icon="inline-start" />
              Locations
            </Button>
            <Button variant="ghost" size="sm" render={<Link href="/dashboard/billing" />}>
              <CreditCardIcon data-icon="inline-start" />
              Billing
            </Button>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Badge variant={user.plan === "pro" ? "default" : "secondary"} className="capitalize">
              {user.plan}
            </Badge>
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
          <Link href="/dashboard" className="flex-1 py-2 text-center text-sm font-medium">
            Locations
          </Link>
          <Link href="/dashboard/billing" className="flex-1 py-2 text-center text-sm font-medium">
            Billing
          </Link>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl px-4 py-6 md:px-6 md:py-8">{children}</main>
    </div>
  );
}

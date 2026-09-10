"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ActivityIcon,
  BadgeDollarSignIcon,
  ExternalLinkIcon,
  LayoutDashboardIcon,
  LockOpenIcon,
  PlusIcon,
  RocketIcon,
  WorkflowIcon,
  ZapIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const nav = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboardIcon, exact: true },
  { href: "/admin/launch", label: "Launch kit", icon: RocketIcon },
  { href: "/workflows", label: "Workflows", icon: WorkflowIcon },
  { href: "/runs", label: "Runs", icon: ActivityIcon },
  { href: "/monetize", label: "Monetize", icon: BadgeDollarSignIcon },
];

export function AppShell({
  children,
  unprotected = false,
}: {
  children: React.ReactNode;
  unprotected?: boolean;
}) {
  const pathname = usePathname();

  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="hidden w-60 shrink-0 border-r border-border bg-sidebar md:flex md:flex-col">
        <div className="flex h-14 items-center gap-2 border-b border-border px-5">
          <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <ZapIcon className="size-4" />
          </span>
          <div className="leading-tight">
            <div className="font-semibold tracking-tight">FlowForge</div>
            <div className="text-[10px] text-muted-foreground uppercase tracking-wide">Owner admin</div>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-3">
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                isActive(item.href, item.exact) && "bg-muted text-foreground",
              )}
            >
              <item.icon className="size-4" />
              {item.label}
            </Link>
          ))}
          <Link
            href="/"
            className="mt-2 flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ExternalLinkIcon className="size-4" />
            TapReview product
          </Link>
        </nav>
        <div className="border-t border-border p-3">
          <Button className="w-full" render={<Link href="/workflows/new" />}>
            <PlusIcon data-icon="inline-start" />
            New workflow
          </Button>
        </div>
      </aside>

      <header className="flex h-14 items-center justify-between border-b border-border px-4 md:hidden">
        <Link href="/admin" className="flex items-center gap-2 font-semibold">
          <span className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <ZapIcon className="size-4" />
          </span>
          FlowForge
        </Link>
        <Button size="sm" render={<Link href="/workflows/new" />}>
          <PlusIcon data-icon="inline-start" />
          New
        </Button>
      </header>

      <main className="flex-1 pb-20 md:pb-0">
        {unprotected && (
          <div className="flex items-center gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-800 dark:text-amber-300 md:px-8">
            <LockOpenIcon className="size-3.5" />
            Admin area is open. Set <code className="rounded bg-background/60 px-1">ADMIN_PASSWORD</code> in
            .env.local before deploying so customers cannot reach it.
          </div>
        )}
        <div className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-8">{children}</div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-background/95 backdrop-blur md:hidden">
        {nav.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium text-muted-foreground",
              isActive(item.href, item.exact) && "text-foreground",
            )}
          >
            <item.icon className="size-5" />
            {item.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

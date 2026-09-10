import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowRightIcon, PlusIcon, QrCodeIcon, StarIcon } from "lucide-react";
import { getCurrentUser } from "@/lib/reviews/auth";
import { reviews } from "@/lib/reviews/store";
import { PLAN_LIMITS } from "@/lib/reviews/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Locations" };

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const locations = await reviews.listLocations(user.id);
  if (locations.length === 0) redirect("/dashboard/locations/new");

  const stats = await Promise.all(locations.map((l) => reviews.stats(l.id)));
  const limit = PLAN_LIMITS[user.plan].locations;
  const canAdd = locations.length < limit;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Locations</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {locations.length} of {limit} on the {user.plan} plan
          </p>
        </div>
        {canAdd ? (
          <Button render={<Link href="/dashboard/locations/new" />}>
            <PlusIcon data-icon="inline-start" />
            Add location
          </Button>
        ) : (
          <Button variant="outline" render={<Link href="/dashboard/billing" />}>
            Upgrade for more locations
          </Button>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {locations.map((loc, i) => {
          const s = stats[i];
          return (
            <Link
              key={loc.id}
              href={`/dashboard/locations/${loc.id}`}
              className="group rounded-2xl border border-border bg-card p-5 transition-colors hover:bg-muted/50"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold">{loc.name}</h2>
                  <p className="truncate font-mono text-xs text-muted-foreground">/r/{loc.slug}</p>
                </div>
                <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
                <div>
                  <div className="text-xs text-muted-foreground">Scans</div>
                  <div className="text-lg font-semibold tabular-nums">{s.views}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Avg rating</div>
                  <div className="flex items-center gap-1 text-lg font-semibold tabular-nums">
                    {s.average ?? "—"}
                    {s.average && <StarIcon className="size-4 fill-amber-400 text-amber-400" />}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">To Google</div>
                  <div className="text-lg font-semibold tabular-nums">{s.googleClicks}</div>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2">
                <Badge variant="secondary">
                  <QrCodeIcon data-icon="inline-start" />
                  QR ready
                </Badge>
                {s.feedback > 0 && <Badge variant="outline">{s.feedback} private feedback</Badge>}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";
import { getCurrentUser } from "@/lib/reviews/auth";
import { reviews } from "@/lib/reviews/store";
import { createLocation } from "@/lib/reviews/actions";
import { PLAN_LIMITS } from "@/lib/reviews/types";
import { LocationForm } from "@/components/reviews/location-form";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Add a location" };

export default async function NewLocationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const sp = await searchParams;
  const existing = await reviews.listLocations(user.id);
  const limits = PLAN_LIMITS[user.plan];
  const welcome = sp.welcome === "1";

  if (existing.length >= limits.locations) {
    return (
      <div className="mx-auto max-w-lg space-y-4 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">You&apos;ve used your location</h1>
        <p className="text-sm text-muted-foreground">
          The free plan includes one location. Pro includes up to {PLAN_LIMITS.pro.locations}, removes the TapReview
          badge and adds instant low-rating alerts.
        </p>
        <Button render={<Link href="/dashboard/billing" />}>See Pro</Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        {existing.length > 0 && (
          <Button variant="ghost" size="sm" className="-ml-2" render={<Link href="/dashboard" />}>
            <ArrowLeftIcon data-icon="inline-start" />
            Locations
          </Button>
        )}
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          {welcome ? "Set up your first location" : "Add a location"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {welcome
            ? "Two fields and you have a QR code to print. You can change everything later."
            : "Each location gets its own link, QR code and stats."}
        </p>
      </div>
      <div className="rounded-2xl border border-border bg-card p-6">
        <LocationForm action={createLocation} submitLabel="Create my review link" alertsEnabled={limits.alerts} />
      </div>
    </div>
  );
}

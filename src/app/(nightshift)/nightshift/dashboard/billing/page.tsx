import type { Metadata } from "next";
import { requireNightshiftUser } from "@/lib/nightshift/page-helpers";
import { creditState } from "@/lib/nightshift/runner";
import { nightshift } from "@/lib/nightshift/store";
import { customerPortalUrl } from "@/lib/reviews/billing";
import { TierPicker } from "@/components/nightshift/tier-picker";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Plan & credits" };

export default async function BillingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireNightshiftUser("/nightshift/dashboard/billing");
  const sp = await searchParams;
  const [credits, companies] = await Promise.all([creditState(user.id), nightshift.listCompanies(user.id)]);
  const portal = customerPortalUrl();
  const pct = credits.unlimited ? 0 : Math.min(100, Math.round((credits.used / Math.max(1, credits.included)) * 100));
  const note =
    sp.paid === "1"
      ? "Payment received. Your plan updates as soon as Stripe confirms."
      : sp.activated === "1"
        ? "Plan activated on this server."
        : sp.need_stripe === "1"
          ? "Add STRIPE_SECRET_KEY to take card payments, or keep self-checkout for this machine."
          : sp.canceled === "1"
            ? "Checkout was canceled. Your current plan is unchanged."
          : null;

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Plan &amp; credits</h1>
        <p className="mt-1 text-sm text-muted-foreground">Signed in as {user.email}.</p>
      </div>
      {note && <p className="rounded-xl border border-border bg-card px-4 py-3 text-sm">{note}</p>}

      <section className="grid gap-4 rounded-2xl border border-border bg-card p-6 md:grid-cols-3">
        <div>
          <p className="text-xs text-muted-foreground">Current plan</p>
          <p className="mt-1 text-xl font-semibold">{credits.unlimited ? "Unlimited" : credits.tier.name}</p>
          <p className="text-xs text-muted-foreground">{credits.unlimited ? "No credit cap on this server" : credits.tier.price ? `$${credits.tier.price} per month` : "Free trial"}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Credits this month</p>
          <p className="mt-1 text-xl font-semibold">{credits.unlimited ? "Unlimited" : `${credits.used} used of ${credits.included}`}</p>
          {!credits.unlimited && (
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
              <div className="h-full bg-violet-600" style={{ width: `${pct}%` }} />
            </div>
          )}
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Companies</p>
          <p className="mt-1 text-xl font-semibold">
            {companies.length}
            {credits.unlimited ? "" : ` of ${credits.tier.companies}`}
          </p>
          {portal && credits.tier.key !== "free" && (
            <Button size="sm" variant="outline" className="mt-2" render={<a href={portal} target="_blank" rel="noreferrer noopener" />}>
              Manage subscription
            </Button>
          )}
        </div>
      </section>

      <TierPicker user={user} current={credits.tier.key} />

      <p className="text-xs text-muted-foreground">
        After checkout, Stripe notifies this server and your plan updates within a few seconds. Each cycle costs one credit per
        company; a cycle that cannot be paid for is skipped and logged in Activity.
      </p>
    </div>
  );
}

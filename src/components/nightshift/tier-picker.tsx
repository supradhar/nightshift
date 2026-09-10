import { CheckIcon } from "lucide-react";
import type { User } from "@/lib/reviews/types";
import { TIERS } from "@/lib/nightshift/tiers";
import { anyTierConfigured, tierCheckoutUrl } from "@/lib/nightshift/billing";
import type { TierKey } from "@/lib/nightshift/types";
import { Button } from "@/components/ui/button";

export function TierPicker({ user, current, compact }: { user: User; current: TierKey; compact?: boolean }) {
  const configured = anyTierConfigured();
  return (
    <section className={`rounded-2xl border border-border bg-card p-5 ${compact ? "" : "md:p-6"}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">Choose a plan</h2>
        <p className="text-xs text-muted-foreground">One credit = one nightly cycle or one on-demand agent run. Credits reset monthly.</p>
      </div>
      {!configured && (
        <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
          Payments are not connected on this server yet. Set <code>STRIPE_LINK_STANDARD</code>, <code>STRIPE_LINK_PRO</code>,{" "}
          <code>STRIPE_LINK_MAX</code>, <code>STRIPE_LINK_MAX2</code>, <code>STRIPE_LINK_MAX3</code> to Stripe Payment Links with matching
          prices to enable checkout.
        </p>
      )}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TIERS.map((t) => {
          const isCurrent = t.key === current;
          const url = tierCheckoutUrl(t, user);
          return (
            <div key={t.key} className={`flex flex-col rounded-xl border p-4 ${isCurrent ? "border-primary" : "border-border"}`}>
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">{t.name}</h3>
                {isCurrent && <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground">Current</span>}
              </div>
              <div className="mt-1 flex items-baseline gap-1">
                <span className="text-2xl font-bold">${t.price}</span>
                <span className="text-xs text-muted-foreground">{t.price ? "/ month" : ""}</span>
              </div>
              <ul className="mt-3 grid gap-1 text-xs text-muted-foreground">
                <li className="flex items-center gap-1.5"><CheckIcon className="size-3.5 text-emerald-600" />{t.companies === 1 ? "1 company" : `${t.companies} companies`}</li>
                <li className="flex items-center gap-1.5"><CheckIcon className="size-3.5 text-emerald-600" />{t.credits} credits / month</li>
                <li className="flex items-center gap-1.5"><CheckIcon className="size-3.5 text-emerald-600" />{t.ads ? "Ad Manager included" : "No Ad Manager"}</li>
              </ul>
              <div className="mt-4">
                {isCurrent ? (
                  <Button size="sm" variant="outline" disabled className="w-full">
                    Your plan
                  </Button>
                ) : t.price === 0 ? (
                  <Button size="sm" variant="outline" disabled className="w-full">
                    Trial
                  </Button>
                ) : url ? (
                  <Button size="sm" className="w-full" render={<a href={url} />}>
                    Choose {t.name}
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" disabled className="w-full">
                    Not available yet
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

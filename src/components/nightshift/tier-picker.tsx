import { CheckIcon } from "lucide-react";
import type { User } from "@/lib/reviews/types";
import { TIERS } from "@/lib/nightshift/tiers";
import { anyTierConfigured, selfCheckoutEnabled, stripeSecretConfigured } from "@/lib/nightshift/billing";
import { startCheckout } from "@/lib/nightshift/actions";
import type { TierKey } from "@/lib/nightshift/types";
import { Button } from "@/components/ui/button";

export function TierPicker({ current, compact }: { user: User; current: TierKey; compact?: boolean }) {
  const stripe = anyTierConfigured();
  const self = selfCheckoutEnabled();
  return (
    <section className={`rounded-2xl border border-border bg-card p-5 ${compact ? "" : "md:p-6"}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold">Choose a plan</h2>
        <p className="text-xs text-muted-foreground">One credit = one nightly cycle or one on-demand agent run. Credits reset monthly.</p>
      </div>
      {!stripe && self && (
        <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
          Stripe is not connected, so plans activate instantly on this server. Add <code>STRIPE_SECRET_KEY</code> to take card payments.
        </p>
      )}
      {stripeSecretConfigured() && (
        <p className="mt-3 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">Checkout goes through Stripe. You are sent back here after paying.</p>
      )}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TIERS.map((t) => {
          const isCurrent = t.key === current;
          const canBuy = Boolean(t.price) && (stripe || self);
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
                ) : canBuy ? (
                  <form action={startCheckout}>
                    <input type="hidden" name="tier" value={t.key} />
                    <Button size="sm" className="w-full" type="submit">
                      {stripeSecretConfigured() ? `Pay $${t.price}/mo` : `Activate ${t.name}`}
                    </Button>
                  </form>
                ) : (
                  <Button size="sm" variant="outline" disabled className="w-full">
                    Add Stripe to sell this plan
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

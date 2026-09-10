import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CheckIcon } from "lucide-react";
import { getCurrentUser } from "@/lib/reviews/auth";
import { checkoutUrl, customerPortalUrl, paymentsConfigured } from "@/lib/reviews/billing";
import { PLAN_LIMITS, PRO_PRICE } from "@/lib/reviews/types";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Billing" };

const FREE = ["1 location", "Unlimited scans and ratings", "Private feedback inbox", "QR code, print sign, share kit", "“Powered by TapReview” on the rating page"];
const PRO = [
  `Up to ${PLAN_LIMITS.pro.locations} locations`,
  "No TapReview branding",
  "Instant email alert on 1–3 star feedback",
  "Everything in Free",
  "Cancel anytime",
];

export default async function BillingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const isPro = user.plan === "pro";
  const checkout = checkoutUrl(user);
  const portal = customerPortalUrl();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Billing</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          You are on the <span className="font-medium text-foreground capitalize">{user.plan}</span> plan.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card className={!isPro ? "border-primary" : ""}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Free</CardTitle>
              {!isPro && <Badge>Current</Badge>}
            </div>
            <CardDescription>
              <span className="text-2xl font-semibold text-foreground">$0</span> forever
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Features items={FREE} />
          </CardContent>
        </Card>

        <Card className={isPro ? "border-primary" : ""}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Pro</CardTitle>
              {isPro && <Badge>Current</Badge>}
            </div>
            <CardDescription>
              <span className="text-2xl font-semibold text-foreground">{PRO_PRICE}</span> / month
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <Features items={PRO} />
            {isPro ? (
              portal ? (
                <Button variant="outline" render={<a href={portal} target="_blank" rel="noreferrer" />}>
                  Manage subscription
                </Button>
              ) : (
                <p className="text-xs text-muted-foreground">To change or cancel, reply to your receipt email.</p>
              )
            ) : checkout ? (
              <Button size="lg" render={<a href={checkout} />}>
                Upgrade to Pro — {PRO_PRICE}/month
              </Button>
            ) : (
              <div className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">
                {paymentsConfigured()
                  ? "Checkout is temporarily unavailable."
                  : "Pro checkout is not connected yet. The owner needs to add STRIPE_PAYMENT_LINK to the environment (see README)."}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <p className="text-xs text-muted-foreground">
        Payments are processed by Stripe. Your plan updates automatically within a few seconds of checkout.
      </p>
    </div>
  );
}

function Features({ items }: { items: string[] }) {
  return (
    <ul className="grid gap-2 text-sm">
      {items.map((i) => (
        <li key={i} className="flex items-start gap-2">
          <CheckIcon className="mt-0.5 size-4 shrink-0 text-emerald-600" />
          {i}
        </li>
      ))}
    </ul>
  );
}

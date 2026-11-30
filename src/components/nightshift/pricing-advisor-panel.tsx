import type { PricingArchitecture } from "@/lib/nightshift/intelligence/pricing-advisor";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function PricingAdvisorPanel({ architecture }: { architecture: PricingArchitecture }) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Recommended packaging ({architecture.verticalName})</CardTitle>
          <CardDescription>
            Anchor tier: ${architecture.recommendedAnchorUsd}/mo · Annual discount: {architecture.annualDiscountPct}%
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          {architecture.tiers.map((tier) => (
            <div key={tier.key} className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold">{tier.name}</p>
                {tier.key === "pro" && <Badge>Anchor</Badge>}
              </div>
              <p className="mt-2 text-3xl font-bold tracking-tight">
                ${tier.monthlyUsd}
                <span className="text-sm font-normal text-muted-foreground">/mo</span>
              </p>
              <p className="text-xs text-muted-foreground">
                ${tier.annualMonthlyUsd}/mo billed annually (${tier.annualTotalUsd}/yr)
              </p>
              <p className="mt-3 text-xs font-medium">{tier.targetBuyer}</p>
              <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                {tier.includedHighlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Pricing rationale</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
            {architecture.rationale.map((line, idx) => (
              <li key={idx}>{line}</li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { MonthlyPnlRow } from "@/lib/nightshift/finance/reconciliation";
import type { SensitivityCell, UnitEconomicsSummary } from "@/lib/nightshift/finance/unit-economics";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function FinanceStudio({
  slug,
  initialProjection,
  initialSensitivity,
  initialPnl,
}: {
  slug: string;
  initialProjection: UnitEconomicsSummary;
  initialSensitivity: SensitivityCell[];
  initialPnl: MonthlyPnlRow[];
}) {
  const [projection, setProjection] = useState(initialProjection);
  const [sensitivity, setSensitivity] = useState(initialSensitivity);
  const [arpaUsd, setArpaUsd] = useState("49");
  const [monthlyNew, setMonthlyNew] = useState("8");
  const [churnPct, setChurnPct] = useState("3.5");
  const [cacUsd, setCacUsd] = useState("65");
  const [opExUsd, setOpExUsd] = useState("450");
  const [busy, setBusy] = useState(false);

  async function recalculate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/nightshift/${slug}/finance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "project",
          arpaUsd: Number(arpaUsd) || 49,
          monthlyNewCustomers: Number(monthlyNew) || 8,
          monthlyChurnPct: Number(churnPct) || 3.5,
          cacUsd: Number(cacUsd) || 65,
          fixedMonthlyOpExUsd: Number(opExUsd) || 450,
          months: 12,
        }),
      });
      const data = (await res.json()) as {
        projection?: UnitEconomicsSummary;
        sensitivity?: SensitivityCell[];
        error?: string;
      };
      if (!res.ok || !data.projection) throw new Error(data.error ?? "Projection failed");
      setProjection(data.projection);
      setSensitivity(data.sensitivity ?? []);
      toast.success("12-month projection updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="12-month MRR" value={`$${projection.endingMrrUsd.toLocaleString()}`} />
        <Metric label="LTV : CAC" value={`${projection.ltvCacRatio}x`} />
        <Metric
          label="CAC payback"
          value={projection.cacPaybackMonths === null ? "—" : `${projection.cacPaybackMonths} mo`}
        />
        <Metric
          label="Break-even month"
          value={projection.breakEvenMonth === null ? "Beyond 12m" : `Month ${projection.breakEvenMonth}`}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Unit economics simulator</CardTitle>
          <CardDescription>Model ARPA, customer acquisition, churn, and fixed overhead over 12 months.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={recalculate} className="grid gap-3 sm:grid-cols-6">
            <div>
              <Label htmlFor="fin-arpa">ARPA ($)</Label>
              <Input id="fin-arpa" type="number" value={arpaUsd} onChange={(e) => setArpaUsd(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="fin-new">New/mo</Label>
              <Input id="fin-new" type="number" value={monthlyNew} onChange={(e) => setMonthlyNew(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="fin-churn">Churn (%)</Label>
              <Input id="fin-churn" type="number" step="0.1" value={churnPct} onChange={(e) => setChurnPct(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="fin-cac">CAC ($)</Label>
              <Input id="fin-cac" type="number" value={cacUsd} onChange={(e) => setCacUsd(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="fin-opex">Fixed OpEx ($)</Label>
              <Input id="fin-opex" type="number" value={opExUsd} onChange={(e) => setOpExUsd(e.target.value)} />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={busy} className="w-full">
                Recalculate
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>12-month cohort projection</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border uppercase text-muted-foreground">
                <th className="py-2 pr-3">Month</th>
                <th className="py-2 pr-3">Customers</th>
                <th className="py-2 pr-3">MRR</th>
                <th className="py-2 pr-3">Gross profit</th>
                <th className="py-2 pr-3">Net cashflow</th>
                <th className="py-2">Ending cash</th>
              </tr>
            </thead>
            <tbody>
              {projection.rows.map((r) => (
                <tr key={r.month} className="border-b border-border/50">
                  <td className="py-1.5 pr-3 font-mono">M{r.month}</td>
                  <td className="py-1.5 pr-3">{r.endingCustomers}</td>
                  <td className="py-1.5 pr-3">${r.mrrUsd.toLocaleString()}</td>
                  <td className="py-1.5 pr-3">${r.grossProfitUsd.toLocaleString()}</td>
                  <td className="py-1.5 pr-3">${r.netCashflowUsd.toLocaleString()}</td>
                  <td className="py-1.5">${r.endingCashUsd.toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {sensitivity.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Price × Churn sensitivity</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-4">
            {sensitivity.slice(0, 12).map((cell, idx) => (
              <div key={idx} className="rounded-xl border border-border p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-medium">${cell.priceUsd}/mo</span>
                  <Badge variant="outline">{cell.churnPct}% churn</Badge>
                </div>
                <p className="mt-1 text-muted-foreground">
                  MRR ${cell.endingMrrUsd.toLocaleString()} · {cell.ltvCacRatio}x LTV:CAC
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {initialPnl.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Historical ledger P&L</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {initialPnl.map((row) => (
              <div key={row.month} className="flex items-center justify-between rounded-lg border border-border p-2.5">
                <span className="font-mono">{row.month}</span>
                <span>Rev ${row.revenue.toFixed(2)}</span>
                <span>Exp ${row.expenses.toFixed(2)}</span>
                <Badge variant={row.net >= 0 ? "default" : "secondary"}>Net ${row.net.toFixed(2)}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}

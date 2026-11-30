"use client";

import { useState } from "react";
import { toast } from "sonner";
import type { InvoiceRecord, PromoCode } from "@/lib/nightshift/runtime/billing-portal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function BillingPanel({
  slug,
  initialSummary,
  initialPromos,
  initialInvoices,
}: {
  slug: string;
  initialSummary: {
    paidOrders: number;
    uniqueCustomers: number;
    grossCents: number;
    refundedCents: number;
    netCents: number;
    arpuCents: number;
  };
  initialPromos: PromoCode[];
  initialInvoices: InvoiceRecord[];
}) {
  const [promos, setPromos] = useState(initialPromos);
  const [invoices, setInvoices] = useState(initialInvoices);
  const [code, setCode] = useState("");
  const [pct, setPct] = useState("20");
  const [busy, setBusy] = useState(false);

  const fmt = (cents: number) => `$${(cents / 100).toFixed(2)}`;

  async function createPromo(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch(`/api/c/${slug}/billing`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_promo",
          code,
          discountType: "percent",
          value: Number(pct) || 10,
        }),
      });
      const data = (await res.json()) as { promo?: PromoCode; error?: string };
      if (!res.ok || !data.promo) throw new Error(data.error ?? "Failed to create promo");
      setPromos((prev) => [data.promo!, ...prev]);
      setCode("");
      toast.success(`Created promo code ${data.promo.code}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  async function refund(invoiceId: string) {
    const res = await fetch(`/api/c/${slug}/billing`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "refund", invoiceId }),
    });
    if (res.ok) {
      setInvoices((prev) => prev.map((inv) => (inv.id === invoiceId ? { ...inv, status: "refunded" } : inv)));
      toast.success("Invoice marked refunded");
    }
  }

  return (
    <div className="mt-6 space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <CardMetric label="Net revenue" value={fmt(initialSummary.netCents)} />
        <CardMetric label="Paid orders" value={String(initialSummary.paidOrders)} />
        <CardMetric label="Customers" value={String(initialSummary.uniqueCustomers)} />
        <CardMetric label="ARPU" value={fmt(initialSummary.arpuCents)} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Promo & coupon codes</CardTitle>
          <CardDescription>Create percentage discounts for launch campaigns or VIP customers.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={createPromo} className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="promo-code">Code</Label>
              <Input id="promo-code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="LAUNCH25" required />
            </div>
            <div>
              <Label htmlFor="promo-pct">Discount (%)</Label>
              <Input id="promo-pct" type="number" min={1} max={100} value={pct} onChange={(e) => setPct(e.target.value)} required />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={busy} className="w-full">
                Create promo
              </Button>
            </div>
          </form>

          <div className="space-y-2">
            {promos.map((p) => (
              <div key={p.id} className="flex items-center justify-between rounded-xl border border-border p-3 text-sm">
                <span className="font-mono font-medium">{p.code}</span>
                <Badge variant="secondary">
                  {p.discountType === "percent" ? `${p.value}% off` : fmt(p.value)} · {p.redemptions} used
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Invoices</CardTitle>
          <CardDescription>Customer receipts issued from checkout orders.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {invoices.length === 0 ? (
            <p className="text-sm text-muted-foreground">No invoices generated yet.</p>
          ) : (
            invoices.map((inv) => (
              <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3 text-sm">
                <div>
                  <p className="font-mono text-xs font-medium">{inv.invoiceNumber}</p>
                  <p className="text-xs text-muted-foreground">
                    {inv.customerEmail} · {fmt(inv.totalCents)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={inv.status === "paid" ? "default" : "outline"}>{inv.status}</Badge>
                  {inv.status === "paid" && (
                    <Button variant="outline" size="sm" onClick={() => refund(inv.id)}>
                      Refund
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function CardMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}

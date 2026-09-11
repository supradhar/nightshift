import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { productPaymentsMode } from "@/lib/nightshift/product/checkout";
import { ProductShell } from "@/components/nightshift/product-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  return { title: company ? `Start ${company.name}` : "Checkout" };
}

export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) notFound();
  const product = await ensureProvisioned(company);
  const mode = productPaymentsMode();
  const price = (product.plan.priceCents / 100).toFixed(0);
  const error = sp.error === "email" ? "Enter a valid email." : sp.error === "pay" ? "Checkout did not complete. Try again." : undefined;

  return (
    <ProductShell company={company} product={product} title={`Start ${company.name}`}>
      <p className="mt-2 text-muted-foreground">
        {company.idea} Built for {company.targetCustomer || "people who need this done"}. {product.plan.name} is ${price} per
        month.
      </p>

      {error && (
        <Alert className="mt-6" variant="destructive">
          <AlertTitle>Could not continue</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {sp.canceled === "1" && (
        <Alert className="mt-6">
          <AlertTitle>Checkout canceled</AlertTitle>
          <AlertDescription>Nothing was charged. You can try again or join the waitlist instead.</AlertDescription>
        </Alert>
      )}

      <form action={`/api/c/${company.slug}/checkout`} method="post" className="mt-8 grid max-w-md gap-4">
        <div className="grid gap-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" autoComplete="name" />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" required autoComplete="email" />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="password">Password (optional)</Label>
          <Input id="password" name="password" type="password" minLength={8} autoComplete="new-password" />
        </div>
        <Button type="submit" size="lg">
          {mode === "stripe" ? `Pay $${price}/month with Stripe` : `Start mock plan · $${price}/month`}
        </Button>
        <p className="text-xs text-muted-foreground">
          {mode === "stripe"
            ? "Card payments go to the founder’s Stripe account. Nightshift takes 0%."
            : "Stripe is not connected on this server, so this records a paid order locally so you can test waitlist, ledger and admin. Add STRIPE_SECRET_KEY to take real cards."}
        </p>
      </form>

      <form action={`/api/c/${company.slug}/waitlist`} method="post" className="mt-10 border-t border-border pt-8">
        <input type="hidden" name="source" value="checkout" />
        <p className="text-sm font-medium">Not ready to pay?</p>
        <p className="mt-1 text-sm text-muted-foreground">Join the waitlist. The founder sees you in Workspace.</p>
        <div className="mt-4 flex max-w-md flex-col gap-3 sm:flex-row">
          <Input name="email" type="email" required placeholder="you@email.com" />
          <Button type="submit" variant="outline">
            Join waitlist
          </Button>
        </div>
      </form>
    </ProductShell>
  );
}

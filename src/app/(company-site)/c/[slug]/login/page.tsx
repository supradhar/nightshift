import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { getProductCustomer } from "@/lib/nightshift/product/auth";
import { ProductAppShell } from "@/components/nightshift/product-app-shell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  return { title: company ? `Sign in · ${company.name}` : "Sign in" };
}

export default async function ProductLoginPage({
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
  const customer = await getProductCustomer(slug);
  if (customer) redirect(`/c/${slug}/app`);
  const register = sp.mode === "register";
  const error = typeof sp.error === "string" ? sp.error : "";

  return (
    <ProductAppShell company={company} product={product} customer={null} title={register ? "Create an account" : "Sign in"}>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        {register
          ? `Get a login for ${product.spec?.productTitle ?? company.name}. Checkout also creates an account.`
          : `Operators and paying customers sign in here. New here? Create an account.`}
      </p>
      {error ? (
        <Alert className="mt-6" variant="destructive">
          <AlertTitle>Could not continue</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      <form action={`/api/c/${company.slug}/session`} method="post" className="mt-8 grid max-w-md gap-4">
        <input type="hidden" name="action" value={register ? "register" : "login"} />
        {register ? (
          <div className="grid gap-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" name="name" autoComplete="name" />
          </div>
        ) : null}
        <div className="grid gap-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" required autoComplete="email" />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="password">Password</Label>
          <Input id="password" name="password" type="password" required minLength={8} autoComplete={register ? "new-password" : "current-password"} />
        </div>
        <Button type="submit">{register ? "Create account" : "Sign in"}</Button>
      </form>
      <p className="mt-4 text-sm text-muted-foreground">
        {register ? (
          <a className="font-medium text-foreground underline-offset-4 hover:underline" href={`/c/${company.slug}/login`}>
            Already have an account? Sign in
          </a>
        ) : (
          <a className="font-medium text-foreground underline-offset-4 hover:underline" href={`/c/${company.slug}/login?mode=register`}>
            Create an account
          </a>
        )}
      </p>
    </ProductAppShell>
  );
}

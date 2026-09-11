import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { getProductCustomer } from "@/lib/nightshift/product/auth";
import { hasFeature } from "@/lib/nightshift/product/features";
import { ProductAppShell } from "@/components/nightshift/product-app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  return { title: company ? `Knowledge · ${company.name}` : "Knowledge" };
}

export default async function KnowledgePage({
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
  if (!hasFeature(product, "knowledge")) notFound();
  const customer = await getProductCustomer(slug);

  return (
    <ProductAppShell company={company} product={product} customer={customer} title="Knowledge">
      <p className="mt-2 text-sm text-muted-foreground">
        Articles the chatbot and agents read. This is how the product stays specific to {company.name}.
      </p>
      {sp.error === "title" ? (
        <Alert className="mt-6" variant="destructive">
          <AlertTitle>Could not save</AlertTitle>
          <AlertDescription>Give the article a title and a body.</AlertDescription>
        </Alert>
      ) : null}
      <ul className="mt-8 grid gap-3">
        {!product.knowledge.length && <li className="rounded-2xl border border-dashed border-border px-5 py-10 text-sm text-muted-foreground">No articles yet.</li>}
        {product.knowledge.map((k) => (
          <li key={k.id} className="rounded-2xl border border-border px-4 py-3">
            <p className="font-medium">{k.title}</p>
            <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{k.body}</p>
          </li>
        ))}
      </ul>
      <form action={`/api/c/${company.slug}/ai`} method="post" className="mt-10 grid gap-3 rounded-2xl border border-border p-5">
        <input type="hidden" name="action" value="knowledge" />
        <p className="font-medium">Add article</p>
        <div className="grid gap-2">
          <Label htmlFor="title">Title</Label>
          <Input id="title" name="title" required maxLength={120} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="body">Body</Label>
          <Textarea id="body" name="body" required rows={5} maxLength={4000} />
        </div>
        <div>
          <Button type="submit">Save article</Button>
        </div>
      </form>
    </ProductAppShell>
  );
}

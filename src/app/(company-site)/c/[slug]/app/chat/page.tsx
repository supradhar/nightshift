import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { getProductCustomer } from "@/lib/nightshift/product/auth";
import { hasFeature } from "@/lib/nightshift/product/features";
import { ProductAppShell } from "@/components/nightshift/product-app-shell";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  return { title: company ? `Chat · ${company.name}` : "Chat" };
}

export default async function ChatPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) notFound();
  const product = await ensureProvisioned(company);
  if (!hasFeature(product, "chat")) notFound();
  const customer = await getProductCustomer(slug);

  return (
    <ProductAppShell company={company} product={product} customer={customer} title="Chat">
      <p className="mt-2 text-sm text-muted-foreground">
        This assistant is part of {company.name}. It reads the knowledge base and the company idea. It is not a demo widget.
      </p>
      <ul className="mt-8 grid gap-3">
        {!product.chats.length && (
          <li className="rounded-2xl border border-dashed border-border px-5 py-10 text-sm text-muted-foreground">
            No messages yet. Ask the product a question below.
          </li>
        )}
        {product.chats.map((m) => (
          <li
            key={m.id}
            className="rounded-2xl border border-border px-4 py-3 text-sm"
            style={{ background: m.role === "assistant" ? "transparent" : "color-mix(in oklab, var(--product-brand, #2f6b3c) 8%, transparent)" }}
          >
            <p className="text-xs uppercase tracking-wide opacity-60">{m.role === "assistant" ? company.name : "You"}</p>
            <p className="mt-1 whitespace-pre-wrap">{m.text}</p>
          </li>
        ))}
      </ul>
      <form action={`/api/c/${company.slug}/ai`} method="post" className="mt-8 grid gap-3">
        <input type="hidden" name="action" value="chat" />
        <Textarea name="message" required rows={3} maxLength={2000} placeholder="Ask the product…" />
        <div>
          <Button type="submit">Send</Button>
        </div>
      </form>
    </ProductAppShell>
  );
}

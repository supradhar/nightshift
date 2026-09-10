import { after } from "next/server";
import { NextResponse } from "next/server";
import { nightshift } from "@/lib/nightshift/store";
import { addWaitlist, isValidEmail, normalizeEmail, productStore } from "@/lib/nightshift/product/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { sendWaitlistWelcome } from "@/lib/nightshift/marketing";
import { newId } from "@/lib/nightshift/ids";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) return NextResponse.redirect(new URL("/nightshift", req.url), 303);
  await ensureProvisioned(company);

  const contentType = req.headers.get("content-type") ?? "";
  let email = "";
  let name = "";
  let source = "landing";
  if (contentType.includes("application/json")) {
    const body = (await req.json().catch(() => ({}))) as { email?: string; name?: string; source?: string };
    email = body.email ?? "";
    name = body.name ?? "";
    source = body.source ?? "api";
  } else {
    const fd = await req.formData();
    email = String(fd.get("email") ?? "");
    name = String(fd.get("name") ?? "");
    source = String(fd.get("source") ?? "landing");
  }

  if (!isValidEmail(email)) {
    return NextResponse.redirect(new URL(`/c/${slug}/checkout?error=email`, req.url), 303);
  }

  const normalized = normalizeEmail(email);
  const existed = (await productStore.get(slug))?.waitlist.some((w) => w.email === normalized);
  const row = await addWaitlist(slug, { email, name, source });
  if ("error" in row) {
    return NextResponse.redirect(new URL(`/c/${slug}/checkout?error=email`, req.url), 303);
  }

  await nightshift.mutateCompany(company.id, (c) => {
    const already = c.inbox.some((m) => m.from === row.email && m.body.includes("waitlist"));
    if (already) return;
    c.inbox.unshift({
      id: newId(),
      from: row.email,
      body: `${row.name || row.email} joined the ${c.name} waitlist from the public site.`,
      receivedAt: new Date().toISOString(),
    });
    c.inbox = c.inbox.slice(0, 200);
  });

  if (!existed) {
    after(() => sendWaitlistWelcome(company.id, { email: row.email, name: row.name }));
  }

  const accept = req.headers.get("accept") ?? "";
  if (accept.includes("application/json")) {
    return NextResponse.json({ ok: true, id: row.id });
  }
  return NextResponse.redirect(new URL(`/c/${slug}/joined`, req.url), 303);
}

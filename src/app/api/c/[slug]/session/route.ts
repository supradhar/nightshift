import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { loginCustomer, logoutProduct, registerCustomer, setProductSession } from "@/lib/nightshift/product/auth";
import { redirectTo } from "@/lib/base-url";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) return redirectTo("/nightshift");
  await ensureProvisioned(company);
  const fd = await req.formData();
  const action = String(fd.get("action") ?? "login");

  if (action === "logout") {
    await logoutProduct(slug);
    return redirectTo(`/c/${slug}`);
  }

  const email = String(fd.get("email") ?? "");
  const password = String(fd.get("password") ?? "");
  const name = String(fd.get("name") ?? "");

  if (action === "register") {
    const row = await registerCustomer(slug, { email, name, password });
    if ("error" in row) {
      return redirectTo(`/c/${slug}/login?mode=register&error=${encodeURIComponent(row.error ?? "Could not create the account.")}`);
    }
    await setProductSession(slug, row.token);
    return redirectTo(`/c/${slug}/app`);
  }

  const row = await loginCustomer(slug, { email, password });
  if ("error" in row) {
    return redirectTo(`/c/${slug}/login?error=${encodeURIComponent(row.error ?? "Email or password is wrong.")}`);
  }
  await setProductSession(slug, row.token);
  return redirectTo(`/c/${slug}/app`);
}

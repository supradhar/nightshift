import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { addWorkItem, removeWorkItem, setWorkStatus } from "@/lib/nightshift/product/work";
import { redirectTo } from "@/lib/base-url";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) return redirectTo("/nightshift");
  await ensureProvisioned(company);

  const fd = await req.formData();
  const action = String(fd.get("action") ?? "create");
  const id = String(fd.get("id") ?? "");
  const app = `/c/${slug}/app`;

  if (action === "done" && id) {
    await setWorkStatus(slug, id, "done");
  } else if (action === "reopen" && id) {
    await setWorkStatus(slug, id, "open");
  } else if (action === "delete" && id) {
    await removeWorkItem(slug, id);
  } else if (action === "create") {
    const row = await addWorkItem(slug, {
      title: String(fd.get("title") ?? ""),
      detail: String(fd.get("detail") ?? ""),
      label: String(fd.get("label") ?? ""),
    });
    if ("error" in row) return redirectTo(`${app}?error=title`);
  }

  return redirectTo(app);
}

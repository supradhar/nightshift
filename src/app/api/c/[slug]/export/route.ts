import { nightshift } from "@/lib/nightshift/store";
import { getCurrentUser } from "@/lib/reviews/auth";
import { ensureProvisioned, exportProductZip } from "@/lib/nightshift/product/provision";
import { error } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user) return error("Sign in to download the company repo.", 401);
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company || company.userId !== user.id) return error("Not found", 404);
  const product = await ensureProvisioned(company);
  const zip = await exportProductZip(company, product);
  return new Response(Uint8Array.from(zip), {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="${company.slug}-product.zip"`,
      "cache-control": "no-store",
    },
  });
}

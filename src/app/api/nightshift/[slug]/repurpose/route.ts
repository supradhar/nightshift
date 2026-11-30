import { error, json } from "@/lib/api";
import { getCurrentUser } from "@/lib/reviews/auth";
import { nightshift } from "@/lib/nightshift/store";
import { repurposeCompanyAssets } from "@/lib/nightshift/intelligence/content-repurposer";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser();
  if (!user) return error("Sign in required", 401);

  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company || company.userId !== user.id) return error("Company not found", 404);

  const docs = await nightshift.listDocuments(company.id);
  return json({ assets: repurposeCompanyAssets(company, docs) });
}

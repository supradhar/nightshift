import { error, json } from "@/lib/api";
import { nightshift } from "@/lib/nightshift/store";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { buildCompanyOpenApiSpec } from "@/lib/nightshift/product/openapi";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company) return error("Company not found", 404);
  const product = await ensureProvisioned(company);
  const origin = new URL(request.url).origin;
  return json(buildCompanyOpenApiSpec(company, product, origin));
}

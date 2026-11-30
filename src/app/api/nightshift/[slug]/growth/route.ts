import { error, handleError, json } from "@/lib/api";
import { v } from "@/lib/platform/validation";
import { getCurrentUser } from "@/lib/reviews/auth";
import { nightshift } from "@/lib/nightshift/store";
import { auditLandingHtml } from "@/lib/nightshift/growth/seo-audit";
import { evaluateExperimentResult, growthExperiments } from "@/lib/nightshift/growth/experiments";

export const dynamic = "force-dynamic";

const CreateExpSchema = v.object({
  hypothesis: v.string().trim().min(5).max(200),
  metric: v.string().trim().min(2).max(80),
  variantA: v.string().trim().min(2).max(160),
  variantB: v.string().trim().min(2).max(160),
  impact: v.number().coerce().min(1).max(10),
  confidence: v.number().coerce().min(1).max(10),
  effort: v.number().coerce().min(1).max(10),
});

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser();
  if (!user) return error("Sign in required", 401);

  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company || company.userId !== user.id) return error("Company not found", 404);

  const experiments = await growthExperiments.list(slug);
  const seoAudit = company.websiteHtml ? auditLandingHtml(company.websiteHtml) : null;

  return json({
    seoAudit,
    experiments: experiments.map((exp) => ({
      ...exp,
      result: evaluateExperimentResult(exp),
    })),
  });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const user = await getCurrentUser();
  if (!user) return error("Sign in required", 401);

  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company || company.userId !== user.id) return error("Company not found", 404);

  try {
    const body = CreateExpSchema.parse(await request.json());
    const exp = await growthExperiments.create(slug, body);
    return json({ ok: true, experiment: exp }, { status: 201 });
  } catch (err) {
    return handleError(err);
  }
}

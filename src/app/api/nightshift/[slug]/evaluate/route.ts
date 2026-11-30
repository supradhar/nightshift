import { error, json } from "@/lib/api";
import { getCurrentUser } from "@/lib/reviews/auth";
import { nightshift } from "@/lib/nightshift/store";
import { creditState } from "@/lib/nightshift/runner";
import { buildCompanyIntelligenceReport } from "@/lib/nightshift/intelligence/brief-analyzer";
import { forecastCreditRunway, telemetryStore } from "@/lib/nightshift/intelligence/telemetry";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const user = await getCurrentUser();
  if (!user) return error("Sign in required", 401);

  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company || company.userId !== user.id) {
    return error("Company not found", 404);
  }

  const [docs, credits, allCompanies, modelStats] = await Promise.all([
    nightshift.listDocuments(company.id),
    creditState(user.id),
    nightshift.listCompanies(user.id),
    telemetryStore.modelSummary(company.id),
  ]);

  const report = buildCompanyIntelligenceReport(company, docs);
  const forecast = forecastCreditRunway({
    tierKey: credits.tier.key,
    creditsUsed: credits.used,
    companies: allCompanies,
  });

  return json({
    company: { id: company.id, slug: company.slug, name: company.name },
    report,
    forecast,
    modelStats,
  });
}

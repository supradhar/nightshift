import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { buildCompanyIntegrationSnippets } from "@/lib/nightshift/product/webhook-templates";
import { IntegrationsPanel } from "@/components/nightshift/integrations-panel";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function CompanyIntegrationsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company } = await loadOwnedCompany(slug);
  const baseUrl = process.env.PUBLIC_URL?.trim() || "http://localhost:4820";
  const snippets = buildCompanyIntegrationSnippets(company.slug, baseUrl);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{company.name} developer integrations</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            OpenAPI schema, .ics schedule feed, and copy-pasteable webhook verification snippets.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href={`/nightshift/dashboard/${company.slug}/stack`} />}>
          <ArrowLeftIcon data-icon="inline-start" /> Stack
        </Button>
      </div>

      <IntegrationsPanel snippets={snippets} />
    </div>
  );
}

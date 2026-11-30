import Link from "next/link";
import { loadCompanyProductApp } from "@/lib/nightshift/runtime/page-loader";
import { buildCompanyOpenApiSpec } from "@/lib/nightshift/product/openapi";
import { ProductAppShell } from "@/components/nightshift/product-app-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function ProductApiDocsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company, product, customer } = await loadCompanyProductApp(slug);
  const spec = buildCompanyOpenApiSpec(company, product);

  return (
    <ProductAppShell company={company} product={product} customer={customer} title="API reference">
      <div className="mt-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Badge>OpenAPI {spec.openapi}</Badge>
            <Badge variant="outline">{Object.keys(spec.paths).length} endpoints</Badge>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" render={<a href={`/api/c/${slug}/openapi`} target="_blank" rel="noreferrer" />}>
              Download OpenAPI JSON
            </Button>
            <Button variant="outline" size="sm" render={<Link href={`/c/${slug}/app/webhooks`} />}>
              Manage API keys
            </Button>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>{spec.info.title}</CardTitle>
            <CardDescription>{spec.info.description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {Object.entries(spec.paths).map(([pathKey, methods]) => (
              <div key={pathKey} className="rounded-xl border border-border p-3 text-sm">
                <p className="font-mono text-xs font-medium">{pathKey}</p>
                <div className="mt-2 space-y-1">
                  {Object.entries(methods).map(([method, meta]) => {
                    const m = meta as { summary?: string };
                    return (
                      <div key={method} className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Badge variant="secondary" className="uppercase">
                          {method}
                        </Badge>
                        <span>{m.summary ?? ""}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </ProductAppShell>
  );
}

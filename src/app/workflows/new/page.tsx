import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeftIcon, ArrowRightIcon, PencilRulerIcon } from "lucide-react";
import { getTemplate, templates } from "@/lib/engine/templates";
import { describeTrigger } from "@/lib/format";
import { getBaseUrl } from "@/lib/base-url";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { WorkflowEditor } from "@/components/workflow-editor";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "New workflow" };

export default async function NewWorkflowPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const templateParam = typeof params.template === "string" ? params.template : undefined;
  const template = templateParam && templateParam !== "blank" ? getTemplate(templateParam) : undefined;
  const showEditor = templateParam === "blank" || Boolean(template);

  if (showEditor) {
    return (
      <div className="space-y-6">
        <div>
          <Button variant="ghost" size="sm" className="-ml-2" render={<Link href="/workflows/new" />}>
            <ArrowLeftIcon data-icon="inline-start" />
            Templates
          </Button>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">
            {template ? template.name : "Blank workflow"}
          </h1>
          {template && (
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{template.description}</p>
          )}
        </div>
        <WorkflowEditor template={template} webhookBase={await getBaseUrl()} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">New workflow</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Every template ships with a target customer and a price. Pick the one that matches the businesses
          you can reach fastest.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {templates.map((t) => (
          <Link
            key={t.id}
            href={`/workflows/new?template=${t.id}`}
            className="group flex flex-col rounded-xl border border-border bg-card p-5 transition-colors hover:bg-muted/60"
          >
            <div className="flex items-center gap-2">
              <Badge variant="outline">{t.category}</Badge>
              <Badge variant="secondary">{describeTrigger(t.trigger)}</Badge>
              <ArrowRightIcon className="ml-auto size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </div>
            <h2 className="mt-3 text-base font-semibold">{t.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t.tagline}</p>
            <dl className="mt-4 grid gap-1.5 text-xs">
              <div className="flex gap-2">
                <dt className="w-16 shrink-0 text-muted-foreground">Sell to</dt>
                <dd>{t.sellTo}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-16 shrink-0 text-muted-foreground">Charge</dt>
                <dd className="font-medium text-emerald-700 dark:text-emerald-400">{t.priceHint}</dd>
              </div>
            </dl>
          </Link>
        ))}

        <Link
          href="/workflows/new?template=blank"
          className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border p-5 text-center transition-colors hover:bg-muted/60"
        >
          <PencilRulerIcon className="size-6 text-muted-foreground" />
          <h2 className="mt-3 font-semibold">Start from scratch</h2>
          <p className="mt-1 text-sm text-muted-foreground">Any trigger, any steps.</p>
        </Link>
      </div>
    </div>
  );
}

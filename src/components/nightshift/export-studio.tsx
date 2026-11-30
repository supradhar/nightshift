"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CopyIcon, FileCode2Icon } from "lucide-react";
import type { BundleFile } from "@/lib/nightshift/product/exporter";
import type { DomainSeedBundle } from "@/lib/nightshift/product/blueprints";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function ExportStudio({
  slug,
  files,
  blueprint,
}: {
  slug: string;
  files: BundleFile[];
  blueprint: DomainSeedBundle;
}) {
  const [activePath, setActivePath] = useState(files[0]?.path ?? "schema.sql");
  const activeFile = files.find((f) => f.path === activePath) ?? files[0];

  async function copyContent() {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      toast.success(`Copied ${activeFile.path}`);
    } catch {
      toast.error("Clipboard copy unavailable");
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Recommended vertical schema: {blueprint.spec.productTitle}</CardTitle>
          <CardDescription>
            Entities: {blueprint.spec.entities.map((e) => e.plural).join(", ")} · KPIs:{" "}
            {blueprint.recommendedKpis.join(" · ")}
          </CardDescription>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FileCode2Icon className="size-4" /> Standalone deployment bundle
            </CardTitle>
            <CardDescription>
              Preview generated PostgreSQL DDL, seed SQL, Dockerfile, render.yaml, and server entrypoint for {slug}.
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={copyContent}>
            <CopyIcon data-icon="inline-start" /> Copy file
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {files.map((f) => (
              <Button
                key={f.path}
                size="sm"
                variant={f.path === activePath ? "default" : "outline"}
                onClick={() => setActivePath(f.path)}
              >
                {f.path}
              </Button>
            ))}
          </div>

          {activeFile && (
            <div className="rounded-xl border border-border bg-muted/30 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-xs font-medium">{activeFile.path}</span>
                <Badge variant="secondary">{activeFile.content.split("\n").length} lines</Badge>
              </div>
              <pre className="max-h-96 overflow-auto font-mono text-xs leading-relaxed">
                {activeFile.content}
              </pre>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

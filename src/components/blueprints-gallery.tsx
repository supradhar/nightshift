"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ZapIcon } from "lucide-react";
import type { TemplateParam } from "@/lib/engine/advanced/templates-library";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface BlueprintCardData {
  id: string;
  name: string;
  category: string;
  description: string;
  params: TemplateParam[];
}

export function BlueprintsGallery({ blueprints }: { blueprints: BlueprintCardData[] }) {
  const [values, setValues] = useState<Record<string, Record<string, string>>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  function setParam(bpId: string, key: string, val: string) {
    setValues((prev) => ({
      ...prev,
      [bpId]: { ...(prev[bpId] ?? {}), [key]: val },
    }));
  }

  async function installBlueprint(bp: BlueprintCardData) {
    setBusyId(bp.id);
    try {
      const res = await fetch("/api/workflows/blueprints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ blueprintId: bp.id, params: values[bp.id] ?? {} }),
      });
      const data = (await res.json()) as { workflow?: { name: string }; error?: string };
      if (!res.ok || !data.workflow) throw new Error(data.error ?? "Install failed");
      toast.success(`Created workflow "${data.workflow.name}"`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {blueprints.map((bp) => (
        <Card key={bp.id}>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">{bp.name}</CardTitle>
              <Badge variant="secondary">{bp.category}</Badge>
            </div>
            <CardDescription>{bp.description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {bp.params.map((p) => (
              <div key={p.key} className="space-y-1">
                <Label htmlFor={`${bp.id}-${p.key}`} className="text-xs">
                  {p.label} {p.required ? "*" : ""}
                </Label>
                <Input
                  id={`${bp.id}-${p.key}`}
                  value={values[bp.id]?.[p.key] ?? ""}
                  onChange={(e) => setParam(bp.id, p.key, e.target.value)}
                  placeholder={p.placeholder}
                />
              </div>
            ))}
            <Button size="sm" onClick={() => installBlueprint(bp)} disabled={busyId === bp.id}>
              <ZapIcon data-icon="inline-start" /> Create workflow
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

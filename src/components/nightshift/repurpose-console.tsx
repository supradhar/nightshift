"use client";

import { toast } from "sonner";
import { CopyIcon } from "lucide-react";
import type { RepurposedAssets } from "@/lib/nightshift/intelligence/content-repurposer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function RepurposeConsole({ assets }: { assets: RepurposedAssets }) {
  async function copy(label: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Copied ${label}`);
    } catch {
      toast.error("Clipboard copy unavailable");
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle>X thread ({assets.xThread.length} posts)</CardTitle>
            <CardDescription>Auto-split under 280 characters per post.</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => copy("X thread", assets.xThread.join("\n\n"))}>
            <CopyIcon data-icon="inline-start" /> Copy thread
          </Button>
        </CardHeader>
        <CardContent className="space-y-2">
          {assets.xThread.map((post, idx) => (
            <div key={idx} className="rounded-xl border border-border p-3 text-sm">
              {post}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle>LinkedIn founder post</CardTitle>
          <Button variant="outline" size="sm" onClick={() => copy("LinkedIn post", assets.linkedInPost)}>
            <CopyIcon data-icon="inline-start" /> Copy post
          </Button>
        </CardHeader>
        <CardContent>
          <pre className="whitespace-pre-wrap rounded-xl border border-border bg-muted/30 p-4 font-sans text-sm">
            {assets.linkedInPost}
          </pre>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle>Product Hunt launch kit</CardTitle>
            <CardDescription>Tagline: {assets.productHuntKit.tagline}</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => copy("Product Hunt comment", assets.productHuntKit.firstComment)}>
            <CopyIcon data-icon="inline-start" /> Copy maker comment
          </Button>
        </CardHeader>
        <CardContent>
          <pre className="whitespace-pre-wrap rounded-xl border border-border bg-muted/30 p-4 font-sans text-sm">
            {assets.productHuntKit.firstComment}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}

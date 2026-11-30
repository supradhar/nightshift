"use client";

import { toast } from "sonner";
import { CopyIcon } from "lucide-react";
import type { PitchDeckDocument } from "@/lib/nightshift/intelligence/pitch-deck";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function PitchDeckPanel({ deck }: { deck: PitchDeckDocument }) {
  async function copyMarkdown() {
    try {
      await navigator.clipboard.writeText(deck.markdown);
      toast.success("Copied pitch deck Markdown");
    } catch {
      toast.error("Clipboard copy unavailable");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={copyMarkdown}>
          <CopyIcon data-icon="inline-start" /> Copy Markdown deck
        </Button>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {deck.slides.map((slide) => (
          <Card key={slide.number}>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-base">{slide.title}</CardTitle>
                <Badge variant="outline">Slide {slide.number}</Badge>
              </div>
              <p className="text-sm font-medium">{slide.headline}</p>
            </CardHeader>
            <CardContent>
              <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
                {slide.bullets.map((b, idx) => (
                  <li key={idx}>{b}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

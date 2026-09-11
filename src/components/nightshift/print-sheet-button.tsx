"use client";

import { Button } from "@/components/ui/button";

export function PrintSheetButton({ label = "Print" }: { label?: string }) {
  return (
    <Button type="button" onClick={() => window.print()}>
      {label}
    </Button>
  );
}

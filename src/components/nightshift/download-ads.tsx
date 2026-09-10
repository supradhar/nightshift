"use client";

import { DownloadIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { adsCsv } from "@/lib/nightshift/share";
import type { AdCampaign } from "@/lib/nightshift/types";

export function DownloadAdsCsv({ campaigns, filename }: { campaigns: AdCampaign[]; filename: string }) {
  if (!campaigns.length) return null;
  return (
    <Button
      size="sm"
      variant="outline"
      type="button"
      onClick={() => {
        const blob = new Blob([adsCsv(campaigns)], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
      }}
    >
      <DownloadIcon data-icon="inline-start" />
      Download CSV
    </Button>
  );
}
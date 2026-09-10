"use client";

import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import { linkedinFeedUrl, xIntentUrl } from "@/lib/nightshift/share";
import type { SocialPlatform } from "@/lib/nightshift/types";

export function SharePostButtons({ body, platform }: { body: string; platform: SocialPlatform }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <CopyButton text={body} label="Copy post" />
      {(platform === "x" || platform === "other") && (
        <Button size="sm" variant="outline" render={<a href={xIntentUrl(body)} target="_blank" rel="noreferrer noopener" />}>
          Post on X
        </Button>
      )}
      {(platform === "linkedin" || platform === "other") && (
        <Button size="sm" variant="outline" render={<a href={linkedinFeedUrl()} target="_blank" rel="noreferrer noopener" />}>
          Open LinkedIn
        </Button>
      )}
    </div>
  );
}
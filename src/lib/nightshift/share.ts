import type { AdCampaign } from "./types";

export function adsCsv(campaigns: AdCampaign[]) {
  const header = "Channel,Campaign,Headline,Primary text,Targeting,Daily budget USD";
  const rows = campaigns.map((c) =>
    [c.channel, c.name, c.headline, c.primaryText.replace(/\s+/g, " "), c.targeting, String(c.dailyBudget)]
      .map((v) => `"${v.replace(/"/g, '""')}"`)
      .join(","),
  );
  return [header, ...rows].join("\n");
}

export function xIntentUrl(body: string) {
  const text = body.trim().length > 280 ? `${body.trim().slice(0, 279)}…` : body.trim();
  return `https://x.com/intent/tweet?text=${encodeURIComponent(text)}`;
}

export function linkedinFeedUrl() {
  return "https://www.linkedin.com/feed/";
}
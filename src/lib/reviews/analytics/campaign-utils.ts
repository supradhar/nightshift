export type CampaignChannel = "qr" | "sms" | "email" | "receipt" | "table_tent";

export function buildCampaignTrackingUrl(baseUrl: string, slug: string, sourceTag: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const cleanTag = sourceTag.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_") || "qr";
  return `${cleanBase}/r/${slug}?src=${encodeURIComponent(cleanTag)}`;
}

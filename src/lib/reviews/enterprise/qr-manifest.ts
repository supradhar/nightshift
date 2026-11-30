import type { Location } from "@/lib/reviews/types";
import { buildCampaignTrackingUrl } from "@/lib/reviews/analytics/campaigns";

/**
 * Multi-location QR manifest generator for franchise onboarding packets.
 */

export interface QrManifestEntry {
  locationId: string;
  name: string;
  slug: string;
  ratingUrl: string;
  qrSvgUrl: string;
  qrPngUrl: string;
  badgeSvgUrl: string;
  printPageUrl: string;
}

export function buildQrManifest(locations: Location[], baseUrl: string): QrManifestEntry[] {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  return locations.map((loc) => ({
    locationId: loc.id,
    name: loc.name,
    slug: loc.slug,
    ratingUrl: buildCampaignTrackingUrl(cleanBase, loc.slug, "qr"),
    qrSvgUrl: `${cleanBase}/api/qr/${encodeURIComponent(loc.slug)}?format=svg&size=512`,
    qrPngUrl: `${cleanBase}/api/qr/${encodeURIComponent(loc.slug)}?format=png&size=512&download=1`,
    badgeSvgUrl: `${cleanBase}/api/r/${encodeURIComponent(loc.slug)}/badge`,
    printPageUrl: `${cleanBase}/dashboard/locations/${loc.id}/print`,
  }));
}

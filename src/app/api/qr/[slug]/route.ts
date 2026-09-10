import QRCode from "qrcode";
import { reviews } from "@/lib/reviews/store";
import { getBaseUrl } from "@/lib/base-url";
import { error } from "@/lib/api";

type Ctx = { params: Promise<{ slug: string }> };

/** QR code for a location's rating page. `?format=png&size=1024` for print, default SVG. */
export async function GET(req: Request, ctx: Ctx) {
  const { slug } = await ctx.params;
  const loc = await reviews.getLocationBySlug(slug);
  if (!loc) return error("Not found", 404);

  const url = `${await getBaseUrl()}/r/${loc.slug}?src=qr`;
  const sp = new URL(req.url).searchParams;
  const format = sp.get("format") === "png" ? "png" : "svg";
  const size = Math.min(Math.max(Number(sp.get("size") ?? 512), 128), 2048);
  const download = sp.get("download") === "1";
  const disposition = download ? `attachment; filename="${loc.slug}-review-qr.${format}"` : "inline";

  if (format === "png") {
    const buf = await QRCode.toBuffer(url, { type: "png", width: size, margin: 2, errorCorrectionLevel: "M" });
    return new Response(new Uint8Array(buf), {
      headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600", "Content-Disposition": disposition },
    });
  }
  const svg = await QRCode.toString(url, { type: "svg", margin: 2, errorCorrectionLevel: "M" });
  return new Response(svg, {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=3600", "Content-Disposition": disposition },
  });
}

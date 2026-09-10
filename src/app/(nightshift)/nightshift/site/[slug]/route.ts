import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Legacy URL. The live product lives at /c/<slug>. */
export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return NextResponse.redirect(new URL(`/c/${slug}`, req.url), 308);
}

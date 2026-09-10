import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/** Legacy URL. The live product lives at /c/<slug>. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return new NextResponse(null, { status: 308, headers: { location: `/c/${slug}` } });
}

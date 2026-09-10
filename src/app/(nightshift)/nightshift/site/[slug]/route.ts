import { nightshift } from "@/lib/nightshift/store";

export const dynamic = "force-dynamic";

/** Serves the Engineer-built landing page as a plain HTML document with scripts disabled by CSP. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const company = await nightshift.getCompanyBySlug(slug);
  if (!company?.websiteHtml) {
    return new Response("<!doctype html><title>Under construction</title><p style='font-family:system-ui;padding:40px'>This site is under construction. The Engineer agent builds it on the next run.</p>", {
      status: 404,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
  return new Response(company.websiteHtml, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data: https:; font-src https: data:; form-action 'none'",
      "x-robots-tag": "noindex",
      "cache-control": "no-store",
    },
  });
}

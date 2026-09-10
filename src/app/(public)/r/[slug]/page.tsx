import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { reviews } from "@/lib/reviews/store";
import { PLAN_LIMITS } from "@/lib/reviews/types";
import { accent } from "@/lib/reviews/accent";
import { RatingFlow } from "@/components/reviews/rating-flow";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const loc = await reviews.getLocationBySlug(slug);
  return {
    title: loc ? `How was your visit to ${loc.name}?` : "Leave a review",
    robots: { index: false },
  };
}

export default async function RatingPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const sp = await searchParams;
  const loc = await reviews.getLocationBySlug(slug);
  if (!loc) notFound();

  const preview = sp.preview === "1";
  const src = typeof sp.src === "string" && /^[a-z0-9_-]{1,20}$/i.test(sp.src) ? sp.src.toLowerCase() : "";
  if (!preview) void reviews.recordEvent(loc.id, "view", undefined, src);

  const owner = await reviews.getUser(loc.userId);
  const branding = PLAN_LIMITS[owner?.plan ?? "free"].branding;
  const a = accent(loc.accent);

  return (
    <div className={`flex min-h-screen flex-col items-center justify-center ${a.soft} px-4 py-10`}>
      <div className="w-full max-w-sm rounded-3xl bg-white p-7 shadow-xl shadow-black/5 ring-1 ring-black/5">
        <div className="text-center">
          <div className={`mx-auto flex size-12 items-center justify-center rounded-2xl ${a.bg} text-xl font-bold text-white`}>
            {loc.name.charAt(0).toUpperCase()}
          </div>
          <h1 className="mt-4 text-xl font-semibold tracking-tight text-slate-900">{loc.name}</h1>
          {loc.tagline && <p className="mt-1 text-sm text-slate-500">{loc.tagline}</p>}
        </div>
        <RatingFlow
          slug={loc.slug}
          name={loc.name}
          googleReviewUrl={loc.googleReviewUrl}
          accent={loc.accent}
          preview={preview}
          src={src}
        />
      </div>
      {branding && (
        <Link href="/" className="mt-6 text-xs text-slate-400 hover:text-slate-600">
          Powered by TapReview
        </Link>
      )}
    </div>
  );
}

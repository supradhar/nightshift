import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { StarIcon } from "lucide-react";
import { getCurrentUser } from "@/lib/reviews/auth";
import { reviews } from "@/lib/reviews/store";
import { PLAN_LIMITS } from "@/lib/reviews/types";
import { accent } from "@/lib/reviews/accent";
import { getBaseUrl } from "@/lib/base-url";
import { PrintButton } from "@/components/reviews/print-button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Print QR sign" };

export default async function PrintPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const loc = await reviews.getLocation(id);
  if (!loc || loc.userId !== user.id) notFound();
  const base = await getBaseUrl();
  const a = accent(loc.accent);
  const branding = PLAN_LIMITS[user.plan].branding;

  return (
    <div className="min-h-screen bg-muted/30 py-8 print:bg-white print:py-0">
      <div className="mx-auto mb-6 flex w-full max-w-[210mm] items-center justify-between px-4 print:hidden">
        <p className="text-sm text-muted-foreground">
          A5-friendly sign. Print on card, laminate it, and put it where customers pay.
        </p>
        <PrintButton />
      </div>

      <div
        className="mx-auto flex w-full max-w-[210mm] flex-col items-center rounded-3xl bg-white px-10 py-14 text-center shadow-sm ring-1 ring-black/5 print:max-w-none print:rounded-none print:shadow-none print:ring-0"
        style={{ minHeight: "270mm" }}
      >
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((v) => (
            <StarIcon key={v} className="size-9 fill-amber-400 text-amber-400" />
          ))}
        </div>
        <h1 className="mt-6 text-4xl font-bold tracking-tight text-slate-900">How did we do?</h1>
        <p className="mt-3 max-w-md text-lg text-slate-600">
          Scan to rate your visit to <span className="font-semibold text-slate-900">{loc.name}</span>. It takes 30 seconds and
          means a lot to our small team.
        </p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/api/qr/${loc.slug}?size=800`}
          alt={`QR code for ${base}/r/${loc.slug}`}
          width={320}
          height={320}
          className="mt-10 size-80"
        />
        <p className="mt-6 font-mono text-base text-slate-500">{`${base}/r/${loc.slug}`.replace(/^https?:\/\//, "")}</p>
        <div className={`mt-auto rounded-full ${a.bg} px-5 py-2 text-sm font-medium text-white`}>Thank you for visiting</div>
        {branding && <p className="mt-6 text-xs text-slate-400">Powered by TapReview</p>}
      </div>
    </div>
  );
}

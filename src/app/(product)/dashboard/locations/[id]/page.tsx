import Link from "next/link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import {
  ArrowLeftIcon,
  CheckCircle2Icon,
  DownloadIcon,
  ExternalLinkIcon,
  MessageSquareIcon,
  PrinterIcon,
  StarIcon,
  UndoIcon,
} from "lucide-react";
import { getCurrentUser } from "@/lib/reviews/auth";
import { reviews } from "@/lib/reviews/store";
import { deleteLocation, toggleFeedbackResolved, updateLocation } from "@/lib/reviews/actions";
import { PLAN_LIMITS, SOURCE_LABELS } from "@/lib/reviews/types";
import { getBaseUrl } from "@/lib/base-url";
import { formatDate, relativeTime } from "@/lib/format";
import { LocationForm } from "@/components/reviews/location-form";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const loc = await reviews.getLocation(id);
  return { title: loc?.name ?? "Location" };
}

export default async function LocationPage({ params, searchParams }: Props) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const sp = await searchParams;
  const loc = await reviews.getLocation(id);
  if (!loc || loc.userId !== user.id) notFound();

  const [stats, feedback, base] = await Promise.all([reviews.stats(loc.id), reviews.listFeedback(loc.id), getBaseUrl()]);
  const link = `${base}/r/${loc.slug}`;
  const limits = PLAN_LIMITS[user.plan];
  const maxBar = Math.max(1, ...Object.values(stats.distribution));
  const openFeedback = feedback.filter((f) => !f.resolved);

  const smsText = `Thanks for choosing ${loc.name}! Could you take 30 seconds to rate your visit? ${link}?src=sms`;
  const emailText = `Subject: How did we do?\n\nHi there,\n\nThank you for visiting ${loc.name}. We'd love to know how it went — it takes about 30 seconds:\n\n${link}?src=email\n\nIf anything wasn't right, the same link lets you tell us privately so we can fix it.\n\nThanks again,\nThe ${loc.name} team`;
  const receiptText = `Enjoyed your visit? Scan the QR code or visit ${link.replace(/^https?:\/\//, "")}?src=receipt to leave us a quick rating.`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <Button variant="ghost" size="sm" className="-ml-2" render={<Link href="/dashboard" />}>
            <ArrowLeftIcon data-icon="inline-start" />
            Locations
          </Button>
          <h1 className="mt-2 truncate text-2xl font-semibold tracking-tight">{loc.name}</h1>
          <a href={link} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 font-mono text-xs text-muted-foreground hover:underline">
            {link}
            <ExternalLinkIcon className="size-3" />
          </a>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" render={<a href={`/r/${loc.slug}?preview=1`} target="_blank" rel="noreferrer" />}>
            Preview page
          </Button>
          <Button render={<Link href={`/dashboard/locations/${loc.id}/print`} />}>
            <PrinterIcon data-icon="inline-start" />
            Print QR sign
          </Button>
        </div>
      </div>

      {sp.created === "1" && (
        <Alert>
          <CheckCircle2Icon />
          <AlertTitle>Your review link is live</AlertTitle>
          <AlertDescription>
            Print the QR sign for the counter, add the link to receipts and follow-up texts, and watch the ratings arrive here.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Scans" value={stats.views} hint={`${stats.last7d.views} in last 7 days`} />
        <Stat
          label="Average rating"
          value={stats.average ?? "—"}
          hint={`${stats.ratings} rating${stats.ratings === 1 ? "" : "s"}`}
          star={stats.average !== null}
        />
        <Stat
          label="Sent to Google"
          value={stats.googleClicks}
          hint={stats.ratings ? `${Math.round((stats.googleClicks / stats.ratings) * 100)}% of raters` : "no ratings yet"}
        />
        <Stat label="Private feedback" value={stats.feedback} hint={`${openFeedback.length} awaiting reply`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Share kit</CardTitle>
              <CardDescription>Everything you need to put the link in front of customers.</CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="qr">
                <TabsList className="w-full">
                  <TabsTrigger value="qr" className="flex-1">QR code</TabsTrigger>
                  <TabsTrigger value="sms" className="flex-1">Text message</TabsTrigger>
                  <TabsTrigger value="email" className="flex-1">Email</TabsTrigger>
                  <TabsTrigger value="receipt" className="flex-1">Receipt</TabsTrigger>
                </TabsList>
                <TabsContent value="qr" className="mt-4 flex flex-col gap-4 sm:flex-row">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/qr/${loc.slug}?size=320`}
                    alt={`QR code linking to ${link}`}
                    width={160}
                    height={160}
                    className="size-40 shrink-0 rounded-xl border border-border bg-white p-2"
                  />
                  <div className="grid content-start gap-2 text-sm">
                    <p className="text-muted-foreground">
                      Stick it on the counter, the door, table tents, invoices and vehicle doors. Every scan opens your rating page.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" render={<a href={`/api/qr/${loc.slug}?format=png&size=1024&download=1`} />}>
                        <DownloadIcon data-icon="inline-start" />
                        PNG
                      </Button>
                      <Button variant="outline" size="sm" render={<a href={`/api/qr/${loc.slug}?download=1`} />}>
                        <DownloadIcon data-icon="inline-start" />
                        SVG
                      </Button>
                      <CopyButton text={link} label="Copy link" />
                    </div>
                  </div>
                </TabsContent>
                <ScriptTab value="sms" text={smsText} hint="Send after every job or appointment. Works in any SMS or WhatsApp app." />
                <ScriptTab value="email" text={emailText} hint="Paste into your email tool or booking system's follow-up template." />
                <ScriptTab value="receipt" text={receiptText} hint="Add to the footer of receipts and invoices." />
              </Tabs>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquareIcon className="size-4" />
                Private feedback
              </CardTitle>
              <CardDescription>
                Customers who rated 1–3 stars (or chose to write a note) sent these to you instead of posting publicly.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {feedback.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  No private feedback yet. That&apos;s a good sign.
                </p>
              ) : (
                <div className="divide-y divide-border">
                  {feedback.map((f) => (
                    <div key={f.id} className={`flex gap-3 py-3 ${f.resolved ? "opacity-60" : ""}`}>
                      <div className="flex shrink-0 items-center gap-0.5 pt-0.5">
                        {[1, 2, 3, 4, 5].map((v) => (
                          <StarIcon key={v} className={`size-3.5 ${v <= f.rating ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"}`} />
                        ))}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm whitespace-pre-wrap">{f.message}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {f.name || "Anonymous"}
                          {f.contact && <> · {f.contact}</>} · {formatDate(f.ts)}
                        </p>
                      </div>
                      <form action={toggleFeedbackResolved} className="shrink-0">
                        <input type="hidden" name="id" value={f.id} />
                        <input type="hidden" name="locationId" value={loc.id} />
                        <input type="hidden" name="resolved" value={f.resolved ? "false" : "true"} />
                        <Button type="submit" variant="ghost" size="sm">
                          {f.resolved ? <UndoIcon data-icon="inline-start" /> : <CheckCircle2Icon data-icon="inline-start" />}
                          {f.resolved ? "Reopen" : "Resolved"}
                        </Button>
                      </form>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Rating breakdown</CardTitle>
              <CardDescription>Created {relativeTime(loc.createdAt)}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2">
              {([5, 4, 3, 2, 1] as const).map((v) => (
                <div key={v} className="flex items-center gap-2 text-sm">
                  <span className="w-3 tabular-nums">{v}</span>
                  <StarIcon className="size-3.5 fill-amber-400 text-amber-400" />
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-amber-400"
                      style={{ width: `${(stats.distribution[v] / maxBar) * 100}%` }}
                    />
                  </div>
                  <span className="w-6 text-right text-xs text-muted-foreground tabular-nums">{stats.distribution[v]}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Scans by source</CardTitle>
              <CardDescription>Which placement brings customers to the page.</CardDescription>
            </CardHeader>
            <CardContent>
              {stats.bySource.length === 0 ? (
                <p className="text-sm text-muted-foreground">No scans yet. The QR code, text and email links are each tagged automatically.</p>
              ) : (
                <div className="grid gap-2 text-sm">
                  {stats.bySource.map((row) => (
                    <div key={row.src} className="flex items-center justify-between gap-3">
                      <span>{SOURCE_LABELS[row.src] ?? row.src}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {row.views} scan{row.views === 1 ? "" : "s"} · {row.googleClicks} to Google
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Settings</CardTitle>
              <CardDescription>
                {limits.branding && (
                  <>
                    Free plan shows a small &ldquo;Powered by TapReview&rdquo; line.{" "}
                    <Link href="/dashboard/billing" className="underline underline-offset-2">
                      Remove it with Pro
                    </Link>
                    .
                  </>
                )}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <LocationForm action={updateLocation} location={loc} submitLabel="Save changes" alertsEnabled={limits.alerts} />
            </CardContent>
          </Card>

          <Card className="border-destructive/30">
            <CardHeader>
              <CardTitle className="text-base">Delete location</CardTitle>
              <CardDescription>Removes the link, QR code, stats and feedback. Printed QR codes will stop working.</CardDescription>
            </CardHeader>
            <CardContent>
              <form action={deleteLocation}>
                <input type="hidden" name="id" value={loc.id} />
                <Button type="submit" variant="destructive" size="sm">
                  Delete {loc.name}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, hint, star }: { label: string; value: string | number; hint: string; star?: boolean }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{label}</div>
        <div className="mt-2 flex items-center gap-1 text-2xl font-semibold tabular-nums">
          {value}
          {star && <StarIcon className="size-5 fill-amber-400 text-amber-400" />}
        </div>
        <div className="mt-1 text-xs text-muted-foreground">{hint}</div>
      </CardContent>
    </Card>
  );
}

function ScriptTab({ value, text, hint }: { value: string; text: string; hint: string }) {
  return (
    <TabsContent value={value} className="mt-4 grid gap-2">
      <pre className="rounded-xl bg-muted p-3 text-xs leading-relaxed whitespace-pre-wrap">{text}</pre>
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">{hint}</p>
        <CopyButton text={text} label="Copy" />
      </div>
    </TabsContent>
  );
}
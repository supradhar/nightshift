import Link from "next/link";
import {
  ArrowRightIcon,
  CheckIcon,
  MessageSquareIcon,
  PrinterIcon,
  QrCodeIcon,
  ShieldCheckIcon,
  StarIcon,
  TrendingUpIcon,
} from "lucide-react";
import { getCurrentUser } from "@/lib/reviews/auth";
import { PLAN_LIMITS, PRO_PRICE } from "@/lib/reviews/types";
import { Brand } from "@/components/reviews/brand";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function LandingPage() {
  const user = await getCurrentUser();
  const cta = user ? { href: "/dashboard", label: "Open dashboard" } : { href: "/signup", label: "Get your free QR code" };

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 md:px-6">
        <Brand />
        <nav className="flex items-center gap-2">
          <Button variant="ghost" size="sm" render={<a href="#pricing" />} className="hidden sm:inline-flex">
            Pricing
          </Button>
          <Button variant="ghost" size="sm" render={<a href="#how" />} className="hidden sm:inline-flex">
            How it works
          </Button>
          {user ? (
            <Button size="sm" render={<Link href="/dashboard" />}>Dashboard</Button>
          ) : (
            <>
              <Button variant="ghost" size="sm" render={<Link href="/login" />}>Log in</Button>
              <Button size="sm" render={<Link href="/signup" />}>Start free</Button>
            </>
          )}
        </nav>
      </header>

      <section className="mx-auto grid w-full max-w-6xl gap-10 px-4 pt-12 pb-16 md:grid-cols-2 md:items-center md:px-6 md:pt-20">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs font-medium text-muted-foreground">
            <StarIcon className="size-3 fill-amber-400 text-amber-400" />
            For local businesses that live on Google
          </span>
          <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-5xl">
            Turn happy customers into Google reviews, one tap at a time.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            A smart link and QR code for your counter, receipts and texts. Customers rate their visit in seconds; happy ones
            land on your Google review page, unhappy ones reach you privately before they post anywhere.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" render={<Link href={cta.href} />}>
              {cta.label}
              <ArrowRightIcon data-icon="inline-end" />
            </Button>
            <Button size="lg" variant="outline" render={<a href="#how" />}>
              See how it works
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Free for one location. No card required. Ready in two minutes.</p>
        </div>

        <PhoneMock />
      </section>

      <section className="border-y border-border bg-muted/30">
        <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-10 text-center sm:grid-cols-3 md:px-6">
          <Proof stat="30 sec" label="from scan to Google review page" />
          <Proof stat="1–3 ★" label="feedback goes to you first, not the internet" />
          <Proof stat="$0" label="to start, printable QR sign included" />
        </div>
      </section>

      <section id="how" className="mx-auto w-full max-w-6xl px-4 py-16 md:px-6">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">How it works</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          <Step
            icon={QrCodeIcon}
            n="1"
            title="Paste your Google review link"
            body="Sign up, name your business, paste the review link from your Google Business Profile. You get a short link and QR code instantly."
          />
          <Step
            icon={PrinterIcon}
            n="2"
            title="Put it where customers pay"
            body="Print the ready-made A5 sign, add the link to receipts, or send the included text message after each job."
          />
          <Step
            icon={TrendingUpIcon}
            n="3"
            title="Watch reviews and feedback arrive"
            body="Customers tap a star. 4–5 stars are invited to post on Google. 1–3 stars tell you privately so you can fix it fast."
          />
        </div>
      </section>

      <section className="bg-muted/30">
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 md:grid-cols-2 md:items-center md:px-6">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Plays by Google&apos;s rules</h2>
            <p className="mt-4 text-muted-foreground">
              Google removes reviews collected by tools that hide the review link from unhappy customers. TapReview never does.
              Every customer sees the option to post publicly; unhappy ones simply get a faster, more personal way to reach you
              first, and most take it.
            </p>
            <ul className="mt-6 grid gap-3 text-sm">
              {[
                "Google review link is always available on the page",
                "Private feedback inbox with resolve tracking",
                "Instant email alert on low ratings (Pro)",
                "No app for customers to install, works on any phone",
              ].map((i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckIcon className="mt-0.5 size-4 text-emerald-600" />
                  {i}
                </li>
              ))}
            </ul>
          </div>
          <div className="grid gap-4">
            <FeatureCard
              icon={ShieldCheckIcon}
              title="Catch problems before they become 1-star reviews"
              body="A customer who tells you privately and hears back within the hour rarely posts publicly. That alone protects your rating."
            />
            <FeatureCard
              icon={MessageSquareIcon}
              title="Ready-made scripts"
              body="Copy-paste text message, email and receipt footer for every location. No copywriting needed."
            />
          </div>
        </div>
      </section>

      <section id="pricing" className="mx-auto w-full max-w-6xl px-4 py-16 md:px-6">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Simple pricing</h2>
        <p className="mt-2 text-muted-foreground">Start free. Upgrade when you want more locations or alerts.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:max-w-3xl">
          <PriceCard
            name="Free"
            price="$0"
            period="forever"
            items={["1 location", "Unlimited scans and ratings", "QR code, print sign, share kit", "Private feedback inbox"]}
            cta={{ href: user ? "/dashboard" : "/signup", label: "Start free" }}
          />
          <PriceCard
            name="Pro"
            price={PRO_PRICE}
            period="per month"
            highlight
            items={[
              `Up to ${PLAN_LIMITS.pro.locations} locations`,
              "Instant email alerts on low ratings",
              "No TapReview branding",
              "Cancel anytime",
            ]}
            cta={{ href: user ? "/dashboard/billing" : "/signup", label: "Start free, upgrade later" }}
          />
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row md:px-6">
          <Brand />
          <p>Built for cafés, salons, clinics, trades and every business that gets found on Google Maps.</p>
        </div>
      </footer>
    </div>
  );
}

function PhoneMock() {
  return (
    <div className="mx-auto w-full max-w-xs">
      <div className="rounded-[2.5rem] border-8 border-slate-900 bg-slate-900 shadow-2xl">
        <div className="rounded-[2rem] bg-indigo-50 px-5 py-8">
          <div className="rounded-3xl bg-white p-6 text-center shadow-lg shadow-black/5 ring-1 ring-black/5">
            <div className="mx-auto flex size-11 items-center justify-center rounded-2xl bg-indigo-600 text-lg font-bold text-white">B</div>
            <p className="mt-3 font-semibold text-slate-900">Bright Smile Dental</p>
            <p className="text-xs text-slate-500">Thanks for visiting us today</p>
            <p className="mt-5 text-sm font-medium text-slate-800">How was your experience today?</p>
            <div className="mt-3 flex justify-center gap-1">
              {[1, 2, 3, 4, 5].map((v) => (
                <StarIcon key={v} className={`size-8 ${v <= 4 ? "fill-amber-400 text-amber-400" : "fill-slate-100 text-slate-200"}`} />
              ))}
            </div>
            <div className="mt-5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white">Leave a Google review</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Proof({ stat, label }: { stat: string; label: string }) {
  return (
    <div>
      <div className="text-3xl font-bold tracking-tight">{stat}</div>
      <div className="mt-1 text-sm text-muted-foreground">{label}</div>
    </div>
  );
}

function Step({ icon: Icon, n, title, body }: { icon: typeof QrCodeIcon; n: string; title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-border p-6">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-xl bg-amber-400/15 text-amber-600">
          <Icon className="size-4" />
        </span>
        <span className="text-xs font-semibold text-muted-foreground">STEP {n}</span>
      </div>
      <h3 className="mt-4 font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}

function FeatureCard({ icon: Icon, title, body }: { icon: typeof QrCodeIcon; title: string; body: string }) {
  return (
    <div className="flex gap-4 rounded-2xl border border-border bg-background p-5">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted">
        <Icon className="size-5" />
      </span>
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}

function PriceCard({
  name,
  price,
  period,
  items,
  cta,
  highlight,
}: {
  name: string;
  price: string;
  period: string;
  items: string[];
  cta: { href: string; label: string };
  highlight?: boolean;
}) {
  return (
    <div className={`flex flex-col rounded-2xl border p-6 ${highlight ? "border-primary shadow-sm" : "border-border"}`}>
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{name}</h3>
        {highlight && <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground">Most popular</span>}
      </div>
      <div className="mt-3 flex items-baseline gap-1">
        <span className="text-3xl font-bold">{price}</span>
        <span className="text-sm text-muted-foreground">{period}</span>
      </div>
      <ul className="mt-5 grid gap-2 text-sm">
        {items.map((i) => (
          <li key={i} className="flex items-start gap-2">
            <CheckIcon className="mt-0.5 size-4 text-emerald-600" />
            {i}
          </li>
        ))}
      </ul>
      <Button className="mt-6" variant={highlight ? "default" : "outline"} render={<Link href={cta.href} />}>
        {cta.label}
      </Button>
    </div>
  );
}

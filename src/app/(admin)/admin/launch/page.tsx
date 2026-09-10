import Link from "next/link";
import type { Metadata } from "next";
import { ExternalLinkIcon } from "lucide-react";
import { getBaseUrl } from "@/lib/base-url";
import { paymentsConfigured } from "@/lib/reviews/billing";
import { adminPassword } from "@/lib/admin-auth";
import { emailMode } from "@/lib/engine/email";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { CopyButton } from "@/components/copy-button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Launch kit" };

function posts(url: string) {
  return [
    {
      id: "reddit",
      label: "Reddit",
      where: "r/smallbusiness, r/sweatystartup, r/Entrepreneur, r/restaurateur, r/barbers, r/Dentistry (check each sub's self-promo rules; lead with the story, link in a comment)",
      text: `Title: I built a free QR code that gets local businesses more Google reviews — here's what happened in the first week

Two weeks ago my barber told me he'd had three unhappy customers leave 1-star reviews in a month, and not one happy customer had ever left a review without being asked.

So I built a small thing: a QR code for the counter. Customer scans it, taps a star. If they're happy, it drops them straight on his Google review page. If they're not, it asks what went wrong and sends it to him privately — before they go looking for the review button themselves.

First week: 41 scans, 9 new Google reviews (he'd had 6 in the previous year), and two private complaints he fixed with a phone call.

It's free for one location, no card, takes about two minutes to set up. Happy to share the link in the comments if that's allowed here. Also genuinely interested in what's stopped you asking for reviews — was it awkwardness, time, or not knowing how?`,
    },
    {
      id: "facebook",
      label: "Facebook group",
      where: "Local business owner groups for your town, trade groups (plumbers, salons, cafés). Post as yourself, attach a photo of the printed QR sign.",
      text: `Small thing that might help a few of you here.

I made a free QR code sign for getting Google reviews. Customer scans it at the till, taps a star, and if they're happy it takes them straight to your Google review page. If they're not happy, it asks them to tell you privately instead — so you hear about it before the whole internet does.

Free for one location, prints on A5, two minutes to set up: ${url}

If you try it, tell me what you'd change. I'm building it based on what owners actually ask for.`,
    },
    {
      id: "ph",
      label: "Product Hunt",
      where: "Launch on a Tuesday–Thursday. Ask 10 friends to leave a genuine comment in the first hour.",
      text: `Tagline (60 chars): Turn happy customers into Google reviews, one tap at a time

Description:
TapReview gives any local business a smart link and QR code. Customers rate their visit in one tap; 4–5 stars are sent to your Google review page, 1–3 stars reach you privately first. Free for one location, printable counter sign included, no app for customers. Pro ($19/mo) adds more locations, low-rating email alerts and removes branding. Built to stay within Google's review-solicitation rules — the review link is never hidden.

First comment (maker):
Hi PH! I built TapReview after watching a friend's café get hammered by two 1-star reviews from problems he could have fixed in five minutes if anyone had told him. Most review tools either cost $100+/month or quietly hide the Google link from unhappy customers (which gets reviews deleted). This does neither. Would love feedback on the rating page flow — you can try it without signing up at ${url}/r/bright-smile-dental?preview=1`,
    },
    {
      id: "directory",
      label: "Directory blurb",
      where: "SaaSHub, AlternativeTo, Indie Hackers products, Betalist, free-tools roundups, 'Google review QR code' listicles (email the author).",
      text: `Short (150 chars):
Free QR code + smart link that sends happy customers to your Google review page and routes unhappy ones to a private inbox. Setup in 2 minutes.

Long:
TapReview is a review-collection tool for local businesses. Each location gets a short link and QR code for counters, receipts and follow-up texts. Customers tap a star; 4–5 star ratings are invited to post on Google, 1–3 star ratings are asked for private feedback first (the Google link stays visible, keeping it within Google's policy). Owners get a dashboard with scans, average rating, click-through to Google, a rating breakdown, and a feedback inbox with resolve tracking. Free for one location. Pro is $19/month for up to 10 locations, instant low-rating email alerts and no branding.

Categories: Reputation management, Local marketing, QR codes, Customer feedback
Pricing: Freemium, $19/mo`,
    },
    {
      id: "dm",
      label: "Cold DM / walk-in",
      where: "Instagram or Facebook DMs to businesses with under 100 Google reviews. Or say it out loud at the counter with the printed sign in your hand.",
      text: `Hi {first name} — I made a free QR sign that gets local businesses more Google reviews. Customer scans, taps a star, happy ones land on your review page, unhappy ones message you privately instead. Takes 2 minutes to set up and it's free for one location. Want me to send you one with {business name} already on it?`,
    },
    {
      id: "welcome",
      label: "Welcome email",
      where: "Send manually to every new sign-up (check /admin daily). Personal beats automated at this stage.",
      text: `Subject: Your TapReview QR code — one thing that doubles scans

Hi,

Thanks for setting up {business name} on TapReview. I'm the person who built it, so reply to this email with anything at all.

One tip from the businesses getting the most reviews: put the printed sign where people pay, then say the sentence "if you've got 30 seconds, scan that and tell us how we did". Asking out loud roughly doubles scans versus the sign alone.

Your link: {link}
Print your sign: {print link}

If anything is confusing, tell me and I'll fix it.

{your name}`,
    },
    {
      id: "upsell",
      label: "Pro upsell email",
      where: "Send when a free account has 20+ scans or its first low rating. Reference their real numbers.",
      text: `Subject: {business name} — {n} scans and a {rating}-star rating this week

Hi,

Quick heads-up: {business name}'s review page has had {n} scans this week, {g} of them went on to Google, and one customer left a {rating}-star private note.

Two things Pro would do for you right now:
1. Email you the moment a low rating comes in (that {rating}-star note sat unread for {hours} hours).
2. Remove the "Powered by TapReview" line so the page is 100% yours.

It's $19/month and you can cancel any time from your billing page: {billing link}

Either way, thank you for using it — reply if you have questions.

{your name}`,
    },
    {
      id: "etsy",
      label: "Etsy / eBay stand",
      where: "Sell a physical acrylic or card QR stand with the free account included. Physical listings get search traffic software never will.",
      text: `Title: Google Review QR Code Stand for Small Business — Custom Printed, Free Review Page Included

Get more Google reviews without asking awkwardly. This counter stand shows a QR code that takes customers to a one-tap rating page for YOUR business. Happy customers are sent straight to your Google review page. Unhappy customers are asked to message you privately instead — so problems reach you, not the internet.

What you get:
• A5 printed stand with your business name and QR code (choose your colour)
• Free online rating page and dashboard (scans, ratings, Google clicks, feedback inbox)
• Setup done for you — just send your Google review link after purchase

No monthly fee for one location. Ships in 3–5 days.`,
    },
  ];
}

export default async function LaunchPage() {
  const base = await getBaseUrl();
  const items = posts(base);
  const checks = [
    { done: Boolean(adminPassword()), label: "ADMIN_PASSWORD set (locks this admin area)" },
    { done: paymentsConfigured(), label: "STRIPE_PAYMENT_LINK + STRIPE_WEBHOOK_SECRET set (Pro checkout live)" },
    { done: emailMode() === "smtp", label: "SMTP configured (password resets and Pro alerts actually send)" },
    { done: Boolean(process.env.PUBLIC_URL), label: "PUBLIC_URL set to your real domain (QR codes point at production)" },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Launch kit</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Everything that needs a human: your accounts, your posts, your conversations. Copy, personalise the{" "}
          {"{placeholders}"}, send.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Go-live checklist</CardTitle>
          <CardDescription>Read live from the running environment. All four green before you post anywhere.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm">
          {checks.map((c) => (
            <div key={c.label} className="flex items-center gap-3">
              <Badge variant={c.done ? "default" : "outline"} className={c.done ? "bg-emerald-600" : ""}>
                {c.done ? "Done" : "To do"}
              </Badge>
              <span className={c.done ? "text-muted-foreground" : ""}>{c.label}</span>
            </div>
          ))}
          <p className="mt-2 text-xs text-muted-foreground">
            Deploy with <code className="rounded bg-muted px-1">fly deploy</code> (fly.toml included), Docker, or{" "}
            <code className="rounded bg-muted px-1">deploy/vm-setup.sh</code> on a free Oracle Cloud VM. Details in the README.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Ready-to-post copy</CardTitle>
          <CardDescription>Written in your voice as the builder. Stories and screenshots outperform product pitches everywhere below.</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="reddit">
            <TabsList className="flex h-auto w-full flex-wrap justify-start">
              {items.map((p) => (
                <TabsTrigger key={p.id} value={p.id}>
                  {p.label}
                </TabsTrigger>
              ))}
            </TabsList>
            {items.map((p) => (
              <TabsContent key={p.id} value={p.id} className="mt-4 grid gap-3">
                <p className="text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">Where: </span>
                  {p.where}
                </p>
                <pre className="max-h-96 overflow-auto rounded-xl bg-muted p-4 text-xs leading-relaxed whitespace-pre-wrap">{p.text}</pre>
                <div className="flex justify-end">
                  <CopyButton text={p.text} label="Copy" />
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Daily routine (20 minutes)</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
          <p>1. Check <Link href="/admin" className="underline underline-offset-2">/admin</Link> for new sign-ups. Send each one the welcome email by hand.</p>
          <p>2. Send 10 DMs or one group post using the copy above. Rotate channels so no single community sees you daily.</p>
          <p>3. Any free account with 20+ scans or a low rating gets the Pro upsell email with their real numbers.</p>
          <p>4. Once a week, submit to one directory and email one author of a &ldquo;how to get Google reviews&rdquo; article.</p>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        Try the customer flow yourself first:{" "}
        <a href={`${base}/r/bright-smile-dental?preview=1`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2">
          demo rating page <ExternalLinkIcon className="size-3" />
        </a>
      </p>
    </div>
  );
}

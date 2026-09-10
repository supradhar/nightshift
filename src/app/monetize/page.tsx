import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRightIcon } from "lucide-react";
import { templates } from "@/lib/engine/templates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CopyButton } from "@/components/copy-button";

export const metadata: Metadata = { title: "Monetize" };

const emailScript = `Subject: Quick question about your enquiries

Hi {first name},

I looked at {business name} on Google today and noticed you take enquiries through your website form.

Most local businesses I speak to take 2–24 hours to reply to those, and by then the customer has already called someone else. I set up a simple system that replies to every enquiry within about 60 seconds with a personal message and a link to book, and texts/emails you the details at the same time.

I can have it live for you by tomorrow and you can try it free for 14 days — no card, no contract. If it doesn't win you at least one extra job in that time, just say so and I'll switch it off.

Worth a 10-minute call this week?

{your name}
{your phone}`;

const dmScript = `Hi {first name} — I help {trade} businesses in {city} reply to website enquiries within a minute, automatically, so they stop losing jobs to whoever answers first. Set up in a day, free for 14 days, $99/month after if you keep it. Want me to send a 2-minute demo?`;

const phoneScript = `"Hi, is that {first name}? I'm {your name}, I'm local. Really quick — when someone fills in the form on your website, how fast do they usually hear back?"

(listen)

"Right, that's what I hear from most people. I set up an automatic reply that goes out in under a minute with your booking link, and pings you the lead at the same time. It's $99 a month, first two weeks are free so you can see the jobs come in. Can I get it running for you this week?"`;

const fiverrGig = `Title: I will set up automated lead follow-up and review requests for your local business

Description:
Losing enquiries because nobody replied fast enough? I'll build you an automation that:
• Replies to every website/form enquiry within 60 seconds with a personal message and your booking link
• Notifies you instantly with the lead's details
• Optionally sends a Google review request when a job is marked complete

Delivered in 48 hours, tested with your real form, with a walkthrough video. Runs on your own free hosting — no monthly platform fee.

Basic $150 — 1 automation (lead follow-up)
Standard $300 — 2 automations + review requests
Premium $500 — 3 automations, invoice reminders, 30 days of tweaks`;

export default function MonetizePage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Revenue playbook</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          The engine costs nothing to run. The money comes from selling one specific outcome to one specific
          type of business, repeatedly. This is the fastest version of that.
        </p>
      </div>

      <Card className="border-emerald-500/30 bg-emerald-500/5">
        <CardHeader>
          <Badge className="w-fit bg-emerald-600 text-white">The offer</Badge>
          <CardTitle className="text-xl">
            &ldquo;Never lose another enquiry&rdquo; — instant lead follow-up for local service businesses
          </CardTitle>
          <CardDescription className="text-base">
            $99 / month per business. 14-day free trial. Set up in 20 minutes with the{" "}
            <Link href="/workflows/new?template=lead-followup" className="underline underline-offset-2">
              Instant lead follow-up
            </Link>{" "}
            template.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <h3 className="font-medium">Why it sells</h3>
            <p className="mt-1 text-muted-foreground">
              Owners know they reply slowly and know it costs them jobs. One extra $300 job a month pays for
              the service three times over. You are not selling &ldquo;automation&rdquo;, you are selling the
              job they would have lost.
            </p>
          </div>
          <div>
            <h3 className="font-medium">Who to target</h3>
            <p className="mt-1 text-muted-foreground">
              Plumbers, electricians, HVAC, roofers, cleaners, landscapers, dentists, physios, gyms, tutors.
              Anyone on Google Maps with a contact form and a review count under 100.
            </p>
          </div>
          <div>
            <h3 className="font-medium">Realistic maths</h3>
            <p className="mt-1 text-muted-foreground">
              Cold outreach converts 2–5%. 100 messages → 3–5 trials → 1–3 paying clients. Ten clients is
              $990/month recurring. That is the first milestone; expect it to take a few hundred messages.
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Today, in order</CardTitle>
            <CardDescription>Nothing here requires spending money.</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="grid gap-3 text-sm">
              <Step n={1} title="Pick one trade and one city.">
                Narrow beats broad: &ldquo;plumbers in Leeds&rdquo;, not &ldquo;small businesses&rdquo;.
              </Step>
              <Step n={2} title="Build your demo client.">
                Create the lead follow-up workflow with a real local business name in the variables, run it with
                the sample payload, screenshot the run log and the emails it would send.
              </Step>
              <Step n={3} title="List 30 businesses from Google Maps.">
                Name, owner first name if visible, website, email or Instagram/Facebook. A spreadsheet is fine.
              </Step>
              <Step n={4} title="Send 30 messages.">
                Use the scripts on the right. Email where you can find one, DM where you cannot, phone the ones
                with a mobile number listed.
              </Step>
              <Step n={5} title="Set up how you get paid.">
                A Stripe Payment Link or PayPal.me link for $99/month is free to create. Send it the day a trial
                converts.
              </Step>
              <Step n={6} title="Post the Fiverr / Upwork gig.">
                A second, one-off revenue stream using the same skill. Copy the listing below.
              </Step>
            </ol>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Outreach scripts</CardTitle>
            <CardDescription>Swap the {"{placeholders}"}, keep it short, send it today.</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="email">
              <TabsList className="w-full">
                <TabsTrigger value="email" className="flex-1">
                  Email
                </TabsTrigger>
                <TabsTrigger value="dm" className="flex-1">
                  DM
                </TabsTrigger>
                <TabsTrigger value="phone" className="flex-1">
                  Phone
                </TabsTrigger>
                <TabsTrigger value="gig" className="flex-1">
                  Gig listing
                </TabsTrigger>
              </TabsList>
              <ScriptPanel value="email" text={emailScript} />
              <ScriptPanel value="dm" text={dmScript} />
              <ScriptPanel value="phone" text={phoneScript} />
              <ScriptPanel value="gig" text={fiverrGig} />
            </Tabs>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Pricing ladder</CardTitle>
          <CardDescription>
            Start every client on Starter. Upsell the next tier after they have seen a lead come in.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <Tier
            name="Starter"
            price="$99 / mo"
            items={["Instant lead follow-up", "Owner notification", "Monthly run report (screenshot the Runs page)"]}
          />
          <Tier
            name="Growth"
            price="$199 / mo"
            highlight
            items={["Everything in Starter", "Google review requests after each job", "Overdue invoice chaser", "Two form sources"]}
          />
          <Tier
            name="Agency care plan"
            price="$299 / mo"
            items={["Sold to web designers, not end clients", "Uptime alerts for up to 10 client sites", "Daily KPI digest", "White-label: they resell it"]}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Delivering a client in 20 minutes</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
          <Step n={1} title="Create the workflow from the template.">
            Name it after the client. Set business_name, owner_email and booking_link in Variables.
          </Step>
          <Step n={2} title="Copy the webhook URL.">
            Paste it into their form tool. Typeform, Jotform, Tally, Gravity Forms, WPForms and Contact Form 7
            (with the Webhooks add-on) all support this natively. Google Forms needs a 10-line Apps Script.
          </Step>
          <Step n={3} title="Submit a test enquiry.">
            Check the run log shows both emails. If SMTP is not configured yet, the log shows the exact message
            that would have been sent.
          </Step>
          <Step n={4} title="Send the client a screenshot and the trial end date.">
            Set a reminder to ask for payment two days before the trial ends.
          </Step>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Zero-cost stack</CardTitle>
          <CardDescription>Everything the engine needs has a free tier that covers your first 50 clients.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <Stack title="Hosting" body="Oracle Cloud Always Free VM, or a Fly.io / Render free instance. Needs one always-on Node process; a spare laptop works for week one." />
          <Stack title="Email sending" body="Brevo (300/day free), Resend (3,000/month free) or a Gmail app password. Plug the SMTP details into .env.local." />
          <Stack title="Payments" body="Stripe Payment Links or PayPal — no monthly fee, they take a percentage only when you get paid." />
          <Stack title="Forms" body="Clients keep whatever form they already have. Tally and Google Forms are free if they have none." />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Every sellable template</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {templates.map((t) => (
            <Link
              key={t.id}
              href={`/workflows/new?template=${t.id}`}
              className="group rounded-xl border border-border p-4 text-sm transition-colors hover:bg-muted/60"
            >
              <div className="flex items-center justify-between">
                <span className="font-medium">{t.name}</span>
                <ArrowRightIcon className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{t.sellTo}</p>
              <p className="mt-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">{t.priceHint}</p>
            </Link>
          ))}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button render={<Link href="/workflows/new?template=lead-followup" />}>
          Build the demo client now
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </div>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
        {n}
      </span>
      <div>
        <div className="font-medium">{title}</div>
        <div className="text-muted-foreground">{children}</div>
      </div>
    </li>
  );
}

function ScriptPanel({ value, text }: { value: string; text: string }) {
  return (
    <TabsContent value={value} className="mt-3 grid gap-2">
      <pre className="max-h-80 overflow-auto rounded-lg bg-muted p-3 text-xs leading-relaxed whitespace-pre-wrap">
        {text}
      </pre>
      <div className="flex justify-end">
        <CopyButton text={text} label="Copy script" />
      </div>
    </TabsContent>
  );
}

function Tier({
  name,
  price,
  items,
  highlight,
}: {
  name: string;
  price: string;
  items: string[];
  highlight?: boolean;
}) {
  return (
    <div className={`rounded-xl border p-4 ${highlight ? "border-primary" : "border-border"}`}>
      <div className="flex items-center justify-between">
        <span className="font-medium">{name}</span>
        {highlight && <Badge>Most clients</Badge>}
      </div>
      <div className="mt-2 text-2xl font-semibold">{price}</div>
      <ul className="mt-3 grid gap-1.5 text-sm text-muted-foreground">
        {items.map((i) => (
          <li key={i} className="flex gap-2">
            <span className="mt-2 size-1 shrink-0 rounded-full bg-foreground/50" />
            {i}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Stack({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-border p-4">
      <div className="font-medium">{title}</div>
      <p className="mt-1 text-muted-foreground">{body}</p>
    </div>
  );
}

import { Trash2Icon } from "lucide-react";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { ensureProvisioned } from "@/lib/nightshift/product/provision";
import { nightshift } from "@/lib/nightshift/store";
import { syncWaitlistIntoLeads } from "@/lib/nightshift/marketing";
import { deleteInboxMessage, deleteLead, deleteLedgerEntry, setCampaignStatus } from "@/lib/nightshift/actions";
import { connectionsFor, mailDeliveryMode } from "@/lib/nightshift/deliver";
import { formatDate, relativeTime } from "@/lib/format";
import { InboxForm, LeadsForm, LedgerForm, SupportReplyForm, EmailWaitlistButton } from "@/components/nightshift/workspace-forms";
import { RunAgentButton } from "@/components/nightshift/run-controls";
import { CopyButton } from "@/components/copy-button";
import { SharePostButtons } from "@/components/nightshift/share-post";
import { DownloadAdsCsv } from "@/components/nightshift/download-ads";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

function money(n: number) {
  return `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default async function WorkspacePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { user, company: owned } = await loadOwnedCompany(slug);
  const product = await ensureProvisioned(owned);
  await syncWaitlistIntoLeads(owned.id);
  const company = (await nightshift.getCompany(owned.id)) ?? owned;
  const mail = mailDeliveryMode(await connectionsFor(user.id));
  const revenue = company.ledger.filter((e) => e.kind === "revenue").reduce((s, e) => s + e.amount, 0);
  const expenses = company.ledger.filter((e) => e.kind === "expense").reduce((s, e) => s + e.amount, 0);
  const waitingLeads = company.leads.filter((l) => !l.contactedAt).length;

  return (
    <div className="grid gap-6">
      <div>
        <h2 className="text-lg font-semibold">Workspace</h2>
        <p className="text-sm text-muted-foreground">
          Marketing mail works like Polsia’s Postmark loop, without scraping strangers: waitlist signups from the live
          site are emailed automatically, and lists you paste get the cold sequence. Connect Resend (free) or SMTP in
          Settings to deliver to real inboxes; otherwise everything lands in Sent.
        </p>
      </div>

      <section id="waitlist" className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold">Product waitlist</h3>
            <p className="text-xs text-muted-foreground">
              {product.waitlist.length} signed up from{" "}
              <a className="underline-offset-4 hover:underline" href={`/c/${company.slug}`} target="_blank" rel="noreferrer noopener">
                /c/{company.slug}
              </a>
              . Each new signup gets Waitlist email 1 immediately, then follow-ups 2 days later.
            </p>
          </div>
          <EmailWaitlistButton companyId={company.id} disabled={!product.waitlist.length} />
        </div>
        <ul className="mt-4 max-h-56 divide-y divide-border overflow-y-auto text-sm">
          {!product.waitlist.length && <li className="py-6 text-center text-muted-foreground">No signups yet. Share the public site.</li>}
          {product.waitlist.map((w) => (
            <li key={w.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{w.name || w.email}</p>
                <p className="truncate text-xs text-muted-foreground">{w.email}</p>
              </div>
              <span className="shrink-0 text-xs text-muted-foreground">{relativeTime(w.createdAt)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section id="leads" className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold">Leads</h3>
            <p className="text-xs text-muted-foreground">
              {company.leads.length} total · {waitingLeads} waiting. Waitlist joiners are emailed as they sign up. Pasted
              leads get the cold sequence as soon as you add them, then follow-ups 2 days later
              {mail === "outbox" ? " into Sent (connect Resend/SMTP to deliver to inboxes)." : ` via ${mail}.`}
            </p>
          </div>
          <RunAgentButton companyId={company.id} agent="outreach" label="Run outreach now" />
        </div>
        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          <LeadsForm companyId={company.id} />
          <ul className="max-h-72 divide-y divide-border overflow-y-auto text-sm">
            {!company.leads.length && <li className="py-6 text-center text-muted-foreground">No leads yet.</li>}
            {company.leads.map((l) => (
              <li key={l.id} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{l.name || l.email}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {l.email}
                    {l.company ? ` · ${l.company}` : ""}
                    {l.source === "waitlist" ? " · waitlist" : l.source === "paste" ? " · pasted" : ""}
                  </p>
                </div>
                <span className={`shrink-0 text-xs ${l.contactedAt ? "text-emerald-600" : "text-muted-foreground"}`}>
                  {l.sequenceStep && l.sequenceStep >= 3
                    ? `Sequence done · ${relativeTime(l.lastEmailedAt ?? l.contactedAt)}`
                    : l.contactedAt
                      ? `Email ${l.sequenceStep ?? 1} · ${relativeTime(l.lastEmailedAt ?? l.contactedAt)}`
                      : "Waiting"}
                </span>
                <form action={deleteLead}>
                  <input type="hidden" name="id" value={company.id} />
                  <input type="hidden" name="leadId" value={l.id} />
                  <Button type="submit" size="icon-sm" variant="ghost" aria-label={`Remove ${l.email}`}>
                    <Trash2Icon />
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="inbox" className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold">Support inbox</h3>
            <p className="text-xs text-muted-foreground">Paste customer messages here. Support drafts a reply immediately; you edit and send.</p>
          </div>
          <RunAgentButton companyId={company.id} agent="support" label="Draft replies now" />
        </div>
        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          <InboxForm companyId={company.id} />
          <ul className="grid max-h-[28rem] gap-3 overflow-y-auto text-sm">
            {!company.inbox.length && <li className="py-6 text-center text-muted-foreground">Inbox is empty.</li>}
            {company.inbox.map((m) => (
              <li key={m.id} className="rounded-xl border border-border p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{m.from}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(m.receivedAt)}</p>
                  </div>
                  <form action={deleteInboxMessage}>
                    <input type="hidden" name="id" value={company.id} />
                    <input type="hidden" name="messageId" value={m.id} />
                    <Button type="submit" size="icon-sm" variant="ghost" aria-label="Remove message">
                      <Trash2Icon />
                    </Button>
                  </form>
                </div>
                <p className="mt-2 whitespace-pre-wrap">{m.body}</p>
                {m.draftReply ? (
                  <div className="mt-3 rounded-lg bg-muted/60 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-muted-foreground">{m.sentAt ? `Sent ${relativeTime(m.sentAt)}` : "Drafted reply"}</p>
                      <CopyButton text={m.draftReply} label="Copy reply" />
                    </div>
                    {m.sentAt ? (
                      <p className="mt-2 whitespace-pre-wrap text-sm">{m.draftReply}</p>
                    ) : (
                      <SupportReplyForm
                        companyId={company.id}
                        messageId={m.id}
                        draft={m.draftReply}
                        canSend={/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.from)}
                      />
                    )}
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-muted-foreground">Drafting a reply now, or it will arrive with the next cycle.</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="ledger" className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold">Ledger</h3>
            <p className="text-xs text-muted-foreground">
              Revenue {money(revenue)} · Expenses {money(expenses)} · Net{" "}
              <span className={revenue - expenses >= 0 ? "text-emerald-600" : "text-destructive"}>{money(revenue - expenses)}</span>. Finance
              reports from these numbers only.
            </p>
          </div>
          <RunAgentButton companyId={company.id} agent="finance" label="Update finance report" />
        </div>
        <div className="mt-4">
          <LedgerForm companyId={company.id} />
        </div>
        <ul className="mt-4 divide-y divide-border text-sm">
          {!company.ledger.length && <li className="py-6 text-center text-muted-foreground">No entries yet. Log your first expense or the first dollar earned.</li>}
          {[...company.ledger].reverse().map((e) => (
            <li key={e.id} className="flex items-center gap-3 py-2">
              <span className="w-24 shrink-0 text-xs text-muted-foreground">{e.date}</span>
              <span className="min-w-0 flex-1 truncate">{e.label}</span>
              <span className={`shrink-0 font-medium ${e.kind === "revenue" ? "text-emerald-600" : ""}`}>
                {e.kind === "revenue" ? "+" : "−"}
                {money(e.amount)}
              </span>
              <form action={deleteLedgerEntry}>
                <input type="hidden" name="id" value={company.id} />
                <input type="hidden" name="entryId" value={e.id} />
                <Button type="submit" size="icon-sm" variant="ghost" aria-label="Remove entry">
                  <Trash2Icon />
                </Button>
              </form>
            </li>
          ))}
        </ul>
      </section>

      <section id="sent" className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold">Sent email</h3>
            <p className="text-xs text-muted-foreground">
              {mail === "outbox"
                ? "Queued here. Connect Resend or SMTP in Settings to deliver to real inboxes."
                : `Delivered via ${mail}.`}
            </p>
          </div>
        </div>
        <ul className="mt-4 max-h-80 divide-y divide-border overflow-y-auto text-sm">
          {!(company.sent ?? []).length && <li className="py-6 text-center text-muted-foreground">Nothing sent yet.</li>}
          {(company.sent ?? []).map((m) => (
            <li key={m.id} className="py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{m.to}</span>
                <Badge variant={m.delivered ? "default" : "secondary"}>{m.delivered ? m.mode : "outbox"}</Badge>
                <span className="ml-auto text-xs text-muted-foreground">{relativeTime(m.sentAt)}</span>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">{m.subject}</p>
              <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-muted-foreground">{m.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="social" className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold">Published posts</h3>
            <p className="text-xs text-muted-foreground">
              Published here each cycle. Post on X in one click, or connect an Activepieces Catch Webhook in Settings (free Zapier replacement).
            </p>
          </div>
          <RunAgentButton companyId={company.id} agent="social" label="Publish posts now" />
        </div>
        <ul className="mt-4 grid gap-3">
          {!(company.posts ?? []).length && <li className="py-6 text-center text-sm text-muted-foreground">No posts yet. Run Social Media.</li>}
          {(company.posts ?? []).map((p) => (
            <li key={p.id} className="rounded-xl border border-border p-3">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="secondary" className="uppercase">{p.platform}</Badge>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">{relativeTime(p.publishedAt)}</span>
                  <SharePostButtons body={p.body} platform={p.platform} />
                </div>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm">{p.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="ads" className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold">Ad campaigns</h3>
            <p className="text-xs text-muted-foreground">Ad Manager writes copy and budget here. Download CSV for Google Ads — Nightshift does not spend money.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <DownloadAdsCsv campaigns={company.campaigns ?? []} filename={`${company.slug}-ads.csv`} />
            <RunAgentButton companyId={company.id} agent="ads" label="Launch campaigns now" />
          </div>
        </div>
        <ul className="mt-4 grid gap-3">
          {!(company.campaigns ?? []).length && <li className="py-6 text-center text-sm text-muted-foreground">No campaigns yet. Run Ad Manager.</li>}
          {(company.campaigns ?? []).map((c) => (
            <li key={c.id} className="rounded-xl border border-border p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-medium">{c.name}</h4>
                <Badge variant="secondary" className="capitalize">{c.channel}</Badge>
                <Badge variant={c.status === "live" ? "default" : "outline"}>{c.status}</Badge>
                <span className="ml-auto text-sm text-muted-foreground">${c.dailyBudget}/day</span>
              </div>
              <p className="mt-2 text-sm font-medium">{c.headline}</p>
              <p className="mt-1 text-sm text-muted-foreground whitespace-pre-wrap">{c.primaryText}</p>
              <p className="mt-2 text-xs text-muted-foreground">Targeting: {c.targeting}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <CopyButton text={`${c.headline}\n\n${c.primaryText}\n\nBudget: $${c.dailyBudget}/day\nTargeting: ${c.targeting}`} label="Copy creative" />
                <form action={setCampaignStatus}>
                  <input type="hidden" name="id" value={company.id} />
                  <input type="hidden" name="campaignId" value={c.id} />
                  <input type="hidden" name="status" value={c.status === "live" ? "paused" : "live"} />
                  <Button type="submit" size="sm" variant="outline">
                    {c.status === "live" ? "Pause" : "Set live"}
                  </Button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

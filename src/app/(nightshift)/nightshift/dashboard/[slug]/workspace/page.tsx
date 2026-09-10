import { Trash2Icon } from "lucide-react";
import { emailMode } from "@/lib/engine/email";
import { loadOwnedCompany } from "@/lib/nightshift/page-helpers";
import { deleteInboxMessage, deleteLead, deleteLedgerEntry } from "@/lib/nightshift/actions";
import { formatDate, relativeTime } from "@/lib/format";
import { InboxForm, LeadsForm, LedgerForm } from "@/components/nightshift/workspace-forms";
import { RunAgentButton } from "@/components/nightshift/run-controls";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

function money(n: number) {
  return `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default async function WorkspacePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { company } = await loadOwnedCompany(slug);
  const revenue = company.ledger.filter((e) => e.kind === "revenue").reduce((s, e) => s + e.amount, 0);
  const expenses = company.ledger.filter((e) => e.kind === "expense").reduce((s, e) => s + e.amount, 0);
  const waitingLeads = company.leads.filter((l) => !l.contactedAt).length;

  return (
    <div className="grid gap-6">
      <div>
        <h2 className="text-lg font-semibold">Workspace</h2>
        <p className="text-sm text-muted-foreground">
          The real-world inputs your agents act on: leads to contact, customer messages to answer, and the money in and out.
        </p>
      </div>

      <section id="leads" className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold">Leads</h3>
            <p className="text-xs text-muted-foreground">
              {company.leads.length} total · {waitingLeads} waiting.{" "}
              {emailMode() === "smtp"
                ? "Email Outreach sends email 1 to up to 5 new leads per run."
                : "Connect SMTP on the server to let Email Outreach send automatically; until then, copy the drafted emails."}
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
                  </p>
                </div>
                <span className={`shrink-0 text-xs ${l.contactedAt ? "text-emerald-600" : "text-muted-foreground"}`}>
                  {l.contactedAt ? `Emailed ${relativeTime(l.contactedAt)}` : "Waiting"}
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
            <p className="text-xs text-muted-foreground">Paste customer messages here. Customer Support drafts a reply for each one; you review and send.</p>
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
                      <p className="text-xs font-medium text-muted-foreground">Drafted reply</p>
                      <CopyButton text={m.draftReply} label="Copy reply" />
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm">{m.draftReply}</p>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-muted-foreground">Reply not drafted yet. Runs with the next cycle or on demand.</p>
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
    </div>
  );
}

"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2Icon, PlusIcon, SendIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/lib/reviews/actions";
import { addInboxMessage, addLeads, addLedgerEntry, emailWaitlistNow, sendSupportReply } from "@/lib/nightshift/actions";

function useResetOnOk(state: FormState) {
  const ref = useRef<HTMLFormElement>(null);
  const prevOk = useRef(false);
  useEffect(() => {
    if (state.ok && !prevOk.current) ref.current?.reset();
    prevOk.current = Boolean(state.ok);
  }, [state]);
  return ref;
}

function useOkToast(state: FormState, message: string) {
  const last = useRef(state);
  const router = useRouter();
  useEffect(() => {
    if (state === last.current) return;
    last.current = state;
    if (state.error) toast.error(state.error);
    else if (state.ok) {
      toast.success(state.message || message);
      const id = setInterval(() => router.refresh(), 2500);
      const stop = setTimeout(() => clearInterval(id), 25_000);
      return () => {
        clearInterval(id);
        clearTimeout(stop);
      };
    }
  }, [state, message, router]);
}

function ErrorLine({ state }: { state: FormState }) {
  if (!state.error) return null;
  return (
    <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {state.error}
    </p>
  );
}

export function LeadsForm({ companyId }: { companyId: string }) {
  const [state, action, pending] = useActionState(addLeads, {});
  const [leads, setLeads] = useState("");
  const ref = useResetOnOk(state);
  useOkToast(state, "Leads saved. Outreach will email them as soon as the team is free.");
  useEffect(() => {
    if (!state.ok) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset controlled field after successful action
    setLeads("");
  }, [state.ok]);
  return (
    <form id="ns-leads-form" ref={ref} action={action} className="grid gap-3">
      <input type="hidden" name="id" value={companyId} />
      <div className="grid gap-1.5">
        <Label htmlFor="lead-lines">Paste extra leads (one per line: Name, email, Company)</Label>
        <Textarea
          id="lead-lines"
          name="leads"
          rows={4}
          required
          value={leads}
          onChange={(e) => setLeads(e.target.value)}
          placeholder={"Dana Lee, dana@brightsmile.com, Bright Smile Dental\nsam@oakcafe.co"}
        />
        <p className="text-xs text-muted-foreground">
          Nightshift will not scrape or invent stranger emails. Waitlist signups from the public site are emailed automatically. Use this box only for people you already know.
        </p>
      </div>
      <ErrorLine state={state} />
      <Button type="submit" size="sm" disabled={pending} className="justify-self-start">
        {pending ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : <PlusIcon data-icon="inline-start" />}
        Add leads
      </Button>
    </form>
  );
}

export function EmailWaitlistButton({ companyId, disabled }: { companyId: string; disabled?: boolean }) {
  const [state, action, pending] = useActionState(emailWaitlistNow, {});
  useOkToast(state, "Waitlist emails queued.");
  return (
    <form action={action}>
      <input type="hidden" name="id" value={companyId} />
      <Button type="submit" size="sm" variant="outline" disabled={pending || disabled}>
        {pending ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : <SendIcon data-icon="inline-start" />}
        Email waitlist now
      </Button>
    </form>
  );
}

export function InboxForm({ companyId }: { companyId: string }) {
  const [state, action, pending] = useActionState(addInboxMessage, {});
  const [from, setFrom] = useState("");
  const [body, setBody] = useState("");
  const ref = useResetOnOk(state);
  useOkToast(state, "Saved. Support is drafting a reply.");
  useEffect(() => {
    if (!state.ok) return;
    /* eslint-disable react-hooks/set-state-in-effect -- reset controlled fields after successful action */
    setFrom("");
    setBody("");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [state.ok]);
  return (
    <form id="ns-inbox-form" ref={ref} action={action} className="grid gap-3">
      <input type="hidden" name="id" value={companyId} />
      <div className="grid gap-1.5">
        <Label htmlFor="from">From</Label>
        <Input id="from" name="from" required maxLength={120} placeholder="jo@example.com" value={from} onChange={(e) => setFrom(e.target.value)} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="body">Message</Label>
        <Textarea
          id="body"
          name="body"
          rows={3}
          required
          maxLength={3000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Hi, does this work with Shopify too? What does it cost?"
        />
      </div>
      <ErrorLine state={state} />
      <Button type="submit" size="sm" disabled={pending} className="justify-self-start">
        {pending ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : <PlusIcon data-icon="inline-start" />}
        Add to inbox
      </Button>
    </form>
  );
}

export function LedgerForm({ companyId }: { companyId: string }) {
  const [state, action, pending] = useActionState(addLedgerEntry, {});
  const ref = useResetOnOk(state);
  useOkToast(state, "Saved. Finance is updating the report.");
  const today = new Date().toISOString().slice(0, 10);
  return (
    <form id="ns-ledger-form" ref={ref} action={action} className="grid gap-3 sm:grid-cols-[auto_1fr_auto_auto_auto] sm:items-end">
      <input type="hidden" name="id" value={companyId} />
      <div className="grid gap-1.5">
        <Label htmlFor="kind">Type</Label>
        <select
          id="kind"
          name="kind"
          defaultValue="expense"
          className="h-9 rounded-lg border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <option value="expense">Expense</option>
          <option value="revenue">Revenue</option>
        </select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="label">Description</Label>
        <Input id="label" name="label" required maxLength={120} placeholder="Domain name" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="amount">Amount (USD)</Label>
        <Input id="amount" name="amount" type="number" min="0.01" step="0.01" required placeholder="12.00" className="w-28" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="date">Date</Label>
        <Input id="date" name="date" type="date" defaultValue={today} className="w-40" />
      </div>
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : <PlusIcon data-icon="inline-start" />}
        Add
      </Button>
      <div className="sm:col-span-5">
        <ErrorLine state={state} />
      </div>
    </form>
  );
}

export function SupportReplyForm({
  companyId,
  messageId,
  draft,
  canSend,
}: {
  companyId: string;
  messageId: string;
  draft: string;
  canSend: boolean;
}) {
  const [state, action, pending] = useActionState(sendSupportReply, {});
  const [text, setText] = useState(draft);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- keep the textarea in sync if support redrafts
    setText(draft);
  }, [draft]);
  useOkToast(state, "Reply sent.");
  return (
    <form action={action} className="mt-3 grid gap-2">
      <input type="hidden" name="id" value={companyId} />
      <input type="hidden" name="messageId" value={messageId} />
      <Textarea name="reply" rows={6} value={text} onChange={(e) => setText(e.target.value)} />
      <div className="flex flex-wrap items-center gap-2">
        {canSend ? (
          <Button type="submit" size="sm" disabled={pending}>
            {pending ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : <SendIcon data-icon="inline-start" />}
            Send
          </Button>
        ) : (
          <p className="text-xs text-muted-foreground">The sender isn’t a valid email, so this can’t be sent. Copy the draft instead.</p>
        )}
      </div>
    </form>
  );
}

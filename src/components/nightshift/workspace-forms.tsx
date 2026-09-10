"use client";

import { useActionState, useEffect, useRef } from "react";
import { Loader2Icon, PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/lib/reviews/actions";
import { addInboxMessage, addLeads, addLedgerEntry } from "@/lib/nightshift/actions";

function useResetOnOk(state: FormState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return ref;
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
  const ref = useResetOnOk(state);
  return (
    <form id="ns-leads-form" ref={ref} action={action} className="grid gap-3">
      <input type="hidden" name="id" value={companyId} />
      <div className="grid gap-1.5">
        <Label htmlFor="leads">Add leads (one per line: Name, email, Company)</Label>
        <Textarea id="leads" name="leads" rows={4} required placeholder={"Dana Lee, dana@brightsmile.com, Bright Smile Dental\nsam@oakcafe.co"} />
      </div>
      <ErrorLine state={state} />
      <Button type="submit" size="sm" disabled={pending} className="justify-self-start">
        {pending ? <Loader2Icon data-icon="inline-start" className="animate-spin" /> : <PlusIcon data-icon="inline-start" />}
        Add leads
      </Button>
    </form>
  );
}

export function InboxForm({ companyId }: { companyId: string }) {
  const [state, action, pending] = useActionState(addInboxMessage, {});
  const ref = useResetOnOk(state);
  return (
    <form id="ns-inbox-form" ref={ref} action={action} className="grid gap-3">
      <input type="hidden" name="id" value={companyId} />
      <div className="grid gap-1.5">
        <Label htmlFor="from">From</Label>
        <Input id="from" name="from" required maxLength={120} placeholder="jo@example.com" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="body">Message</Label>
        <Textarea id="body" name="body" rows={3} required maxLength={3000} placeholder="Hi, does this work with Shopify too? What does it cost?" />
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

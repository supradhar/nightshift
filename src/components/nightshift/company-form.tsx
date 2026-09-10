"use client";

import { useActionState, useEffect, useRef } from "react";
import { CheckIcon, Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/lib/reviews/actions";
import type { Company } from "@/lib/nightshift/types";

const TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Europe/Madrid",
  "Africa/Lagos",
  "Africa/Johannesburg",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
];

export function CompanyForm({
  action,
  company,
  submitLabel,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  company?: Company;
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const tzRef = useRef<HTMLInputElement>(null);

  // Prefill the browser's timezone for new companies (uncontrolled input, so no re-render needed).
  useEffect(() => {
    if (company || !tzRef.current) return;
    try {
      tzRef.current.value = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    } catch {
      /* keep UTC */
    }
  }, [company]);

  return (
    <form action={formAction} className="grid gap-5">
      {company && <input type="hidden" name="id" value={company.id} />}

      <div className="grid gap-1.5">
        <Label htmlFor="name">Company name</Label>
        <Input id="name" name="name" required maxLength={60} defaultValue={company?.name} placeholder="Ledgerly" />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="idea">The idea in one line</Label>
        <Input
          id="idea"
          name="idea"
          required
          maxLength={160}
          defaultValue={company?.idea}
          placeholder="Bookkeeping for Etsy sellers, reconciled every night"
        />
        <p className="text-xs text-muted-foreground">What it does and for whom. The agents build everything from this sentence.</p>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="targetCustomer">Target customer</Label>
        <Input
          id="targetCustomer"
          name="targetCustomer"
          maxLength={160}
          defaultValue={company?.targetCustomer}
          placeholder="Etsy sellers doing $2k–$20k a month"
        />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="description">Anything else the team should know</Label>
        <Textarea
          id="description"
          name="description"
          rows={4}
          maxLength={1200}
          defaultValue={company?.description}
          placeholder="Pricing you have in mind, what you have already built, channels you want to avoid, tone of voice..."
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="grid gap-1.5 sm:col-span-2">
          <Label htmlFor="timezone">Timezone</Label>
          <Input id="timezone" name="timezone" list="nightshift-timezones" ref={tzRef} defaultValue={company?.timezone ?? "UTC"} required />
          <datalist id="nightshift-timezones">
            {TIMEZONES.map((z) => <option key={z} value={z} />)}
          </datalist>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="runHour">Nightly run starts at</Label>
          <select
            id="runHour"
            name="runHour"
            defaultValue={company?.runHour ?? 2}
            className="h-9 rounded-lg border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h}>
                {String(h).padStart(2, "0")}:00
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="externalUrl">Existing website (optional)</Label>
        <Input id="externalUrl" name="externalUrl" defaultValue={company?.externalUrl ?? ""} placeholder="https://" inputMode="url" />
        <p className="text-xs text-muted-foreground">Leave empty and the Engineer builds one for you tonight.</p>
      </div>

      {state.error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p className="flex items-center gap-1.5 text-sm text-emerald-600">
          <CheckIcon className="size-4" /> Saved.
        </p>
      )}

      <Button type="submit" disabled={pending} size="lg" className="justify-self-start">
        {pending && <Loader2Icon data-icon="inline-start" className="animate-spin" />}
        {submitLabel}
      </Button>
    </form>
  );
}

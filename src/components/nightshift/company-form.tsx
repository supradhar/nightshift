"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { CheckIcon, Loader2Icon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { FormState } from "@/lib/reviews/actions";
import { deleteBriefFile } from "@/lib/nightshift/brief-actions";
import { CADENCE_HELP, CADENCE_LABELS, RUN_CADENCES, type Company, type RunCadence } from "@/lib/nightshift/types";

const BRIEF_ACCEPT =
  ".txt,.md,.markdown,.csv,.json,.html,.htm,.rtf,.pdf,.docx,.doc,.xml,.log,.tsv,.yaml,.yml";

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
  const [cadence, setCadence] = useState<RunCadence>(company?.runCadence ?? "always");
  const [autoRun, setAutoRun] = useState(company?.autoRun !== false);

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
    <div className="grid gap-5">
    <form action={formAction} className="grid gap-5">
      {company && <input type="hidden" name="id" value={company.id} />}

      <div className="grid gap-1.5">
        <Label htmlFor="name">Company name</Label>
        <Input id="name" name="name" required maxLength={120} defaultValue={company?.name} placeholder="Ledgerly" />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="idea">The idea</Label>
        <Textarea
          id="idea"
          name="idea"
          required
          rows={8}
          defaultValue={company?.idea}
          placeholder="What you are building, who it is for, how it works, pricing, anything you already know. As long as you need — paste notes, a pitch, a manifesto."
        />
        <p className="text-xs text-muted-foreground">No length limit. Agents read the full brief on every run.</p>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="targetCustomer">Target customer</Label>
        <Textarea
          id="targetCustomer"
          name="targetCustomer"
          rows={3}
          defaultValue={company?.targetCustomer}
          placeholder="Etsy sellers doing $2k–$20k a month"
        />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="description">Anything else the team should know</Label>
        <Textarea
          id="description"
          name="description"
          rows={6}
          defaultValue={company?.description}
          placeholder="Pricing, what you have already built, channels you want to avoid, tone of voice..."
        />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="briefs">Documents</Label>
        <input
          id="briefs"
          name="briefs"
          type="file"
          multiple
          accept={BRIEF_ACCEPT}
          className="block w-full text-sm file:mr-3 file:rounded-lg file:border file:border-border file:bg-muted file:px-3 file:py-1.5 file:text-sm file:font-medium"
        />
        <p className="text-xs text-muted-foreground">
          PDF, Word (.docx), Markdown, text, CSV, HTML. Multiple files. Agents treat these as source of truth.
        </p>
      </div>

      <fieldset className="grid gap-3 rounded-xl border border-border p-4">
        <legend className="px-1 text-sm font-medium">When the team runs</legend>
        <input type="hidden" name="autoRun" value={autoRun ? "on" : "off"} />
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={autoRun}
            onChange={(e) => setAutoRun(e.target.checked)}
            className="mt-1 size-4 accent-primary"
          />
          <span>
            <span className="font-medium">Auto-run</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">
              Starts immediately on save. Turn off to run only when you press the cycle button.
            </span>
          </span>
        </label>
        <div className="grid gap-2 sm:grid-cols-2">
          {RUN_CADENCES.map((key) => (
            <label
              key={key}
              className={`flex cursor-pointer items-start gap-2 rounded-lg border px-3 py-2 text-sm ${cadence === key ? "border-primary bg-muted/40" : "border-border"}`}
            >
              <input
                type="radio"
                name="runCadence"
                value={key}
                checked={cadence === key}
                onChange={() => setCadence(key)}
                className="mt-1"
              />
              <span>
                <span className="font-medium">{CADENCE_LABELS[key]}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{CADENCE_HELP[key]}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className={`grid gap-4 ${cadence === "nightly" ? "sm:grid-cols-3" : ""}`}>
        <div className={`grid gap-1.5 ${cadence === "nightly" ? "sm:col-span-2" : ""}`}>
          <Label htmlFor="timezone">Timezone</Label>
          <Input id="timezone" name="timezone" list="nightshift-timezones" ref={tzRef} defaultValue={company?.timezone ?? "UTC"} required />
          <datalist id="nightshift-timezones">
            {TIMEZONES.map((z) => <option key={z} value={z} />)}
          </datalist>
        </div>
        {cadence === "nightly" && (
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
        )}
        {cadence !== "nightly" && <input type="hidden" name="runHour" value={company?.runHour ?? 2} />}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="externalUrl">Existing website (optional)</Label>
        <Input id="externalUrl" name="externalUrl" defaultValue={company?.externalUrl ?? ""} placeholder="https://" inputMode="url" />
        <p className="text-xs text-muted-foreground">Leave empty and Nightshift hosts a live product page (waitlist + checkout) as soon as you save.</p>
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
      {company?.briefFiles && company.briefFiles.length > 0 && (
        <ul className="divide-y divide-border rounded-xl border border-border text-sm">
          {company.briefFiles.map((f) => (
            <li key={f.id} className="flex items-center gap-3 px-3 py-2">
              <span className="min-w-0 flex-1 truncate">{f.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {(f.size / 1024).toFixed(0)} KB · {f.text.length.toLocaleString()} chars
              </span>
              <form action={deleteBriefFile}>
                <input type="hidden" name="id" value={company.id} />
                <input type="hidden" name="fileId" value={f.id} />
                <Button type="submit" size="icon-sm" variant="ghost" aria-label={`Remove ${f.name}`}>
                  <Trash2Icon />
                </Button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

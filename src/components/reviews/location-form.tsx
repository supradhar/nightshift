"use client";

import { useActionState } from "react";
import { CheckIcon, Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ACCENTS } from "@/lib/reviews/accent";
import type { FormState } from "@/lib/reviews/actions";
import type { Location } from "@/lib/reviews/types";

export function LocationForm({
  action,
  location,
  submitLabel,
  alertsEnabled,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  location?: Location;
  submitLabel: string;
  alertsEnabled: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form action={formAction} className="grid gap-5">
      {location && <input type="hidden" name="id" value={location.id} />}

      <div className="grid gap-1.5">
        <Label htmlFor="name">Business name</Label>
        <Input id="name" name="name" required maxLength={80} defaultValue={location?.name} placeholder="Bright Smile Dental" />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="googleReviewUrl">Google review link</Label>
        <Input
          id="googleReviewUrl"
          name="googleReviewUrl"
          required
          defaultValue={location?.googleReviewUrl}
          placeholder="https://g.page/r/XXXXXXXX/review"
          className="font-mono text-xs"
        />
        <p className="text-xs text-muted-foreground">
          In your Google Business Profile, choose <em>Ask for reviews</em> and copy the link. A Google Maps link to
          your business works too.
        </p>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="tagline">Tagline (optional)</Label>
        <Input
          id="tagline"
          name="tagline"
          maxLength={120}
          defaultValue={location?.tagline}
          placeholder="Thanks for visiting us today"
        />
      </div>

      <div className="grid gap-1.5">
        <Label>Colour</Label>
        <div className="flex flex-wrap gap-2">
          {Object.entries(ACCENTS).map(([key, a]) => (
            <label key={key} className="cursor-pointer">
              <input
                type="radio"
                name="accent"
                value={key}
                defaultChecked={(location?.accent ?? "indigo") === key}
                className="peer sr-only"
              />
              <span
                className={`flex size-9 items-center justify-center rounded-full ${a.bg} text-white ring-offset-2 ring-offset-background peer-checked:ring-2 peer-checked:[&>svg]:opacity-100 ${a.ring} peer-focus-visible:ring-2`}
                title={a.label}
              >
                <CheckIcon className="size-4 opacity-0 transition-opacity" />
              </span>
            </label>
          ))}
        </div>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="notifyEmail">Alert email for low ratings {alertsEnabled ? "" : "(Pro)"}</Label>
        <Input
          id="notifyEmail"
          name="notifyEmail"
          type="email"
          defaultValue={location?.notifyEmail}
          placeholder="owner@business.com"
          disabled={!alertsEnabled}
        />
        <p className="text-xs text-muted-foreground">
          {alertsEnabled
            ? "1–3 star private feedback is emailed here the moment it arrives."
            : "Upgrade to Pro to get an email the moment a customer leaves 1–3 star feedback."}
        </p>
      </div>

      {state.error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      )}
      {state.ok && (
        <p role="status" className="rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400">
          Saved.
        </p>
      )}

      <Button type="submit" disabled={pending} className="w-full sm:w-auto sm:justify-self-start">
        {pending && <Loader2Icon data-icon="inline-start" className="animate-spin" />}
        {submitLabel}
      </Button>
    </form>
  );
}

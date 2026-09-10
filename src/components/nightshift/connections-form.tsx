"use client";

import { useActionState } from "react";
import { CheckIcon, Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveConnections } from "@/lib/nightshift/actions";
import type { FormState } from "@/lib/reviews/actions";

export interface ConnectionsInitial {
  resend: boolean;
  smtp: boolean;
  social: boolean;
  ads: boolean;
  smtpHost: string;
  smtpPort: string;
  smtpUser: string;
  smtpFrom: string;
  socialWebhookUrl: string;
  adsWebhookUrl: string;
  hasSmtpPass: boolean;
  hasResend: boolean;
}

export function ConnectionsForm({ initial }: { initial: ConnectionsInitial }) {
  const [state, action, pending] = useActionState(saveConnections, {} as FormState);

  return (
    <form action={action} className="grid gap-4">
      <div className="grid gap-1.5">
        <Label htmlFor="resendApiKey">Resend API key (easiest real email)</Label>
        <Input id="resendApiKey" name="resendApiKey" type="password" placeholder={initial.hasResend ? "Saved — paste a new key to replace" : "re_..."} />
        <p className="text-xs text-muted-foreground">Free at resend.com. Without this or SMTP, emails still land in the Sent folder.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="smtpHost">SMTP host</Label>
          <Input id="smtpHost" name="smtpHost" defaultValue={initial.smtpHost} placeholder="smtp-relay.brevo.com" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="smtpPort">SMTP port</Label>
          <Input id="smtpPort" name="smtpPort" defaultValue={initial.smtpPort} placeholder="587" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="smtpUser">SMTP user</Label>
          <Input id="smtpUser" name="smtpUser" defaultValue={initial.smtpUser} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="smtpPass">SMTP password</Label>
          <Input id="smtpPass" name="smtpPass" type="password" placeholder={initial.hasSmtpPass ? "Saved — paste to replace" : ""} />
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="smtpFrom">From address</Label>
        <Input id="smtpFrom" name="smtpFrom" defaultValue={initial.smtpFrom} placeholder="Nightshift <hello@yourdomain.com>" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="socialWebhookUrl">Social webhook</Label>
        <Input id="socialWebhookUrl" name="socialWebhookUrl" defaultValue={initial.socialWebhookUrl} placeholder="https://hooks.zapier.com/..." />
        <p className="text-xs text-muted-foreground">JSON POST of published posts. Posts always appear in Workspace even without a webhook.</p>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="adsWebhookUrl">Ads webhook</Label>
        <Input id="adsWebhookUrl" name="adsWebhookUrl" defaultValue={initial.adsWebhookUrl} placeholder="https://hooks.zapier.com/..." />
        <p className="text-xs text-muted-foreground">Optional. Campaigns always launch inside Workspace; this pushes them to your ad tool.</p>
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
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending && <Loader2Icon data-icon="inline-start" className="animate-spin" />}
        Save connections
      </Button>
    </form>
  );
}

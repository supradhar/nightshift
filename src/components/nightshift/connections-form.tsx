"use client";

import { useActionState, useEffect, useRef } from "react";
import { CheckIcon, Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveConnections, sendTestEmail, sendPublishTestNow } from "@/lib/nightshift/actions";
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
  discordWebhookUrl: string;
  telegramChatId: string;
  socialWebhookUrl: string;
  adsWebhookUrl: string;
  hasSmtpPass: boolean;
  hasResend: boolean;
  hasTelegram: boolean;
  hasDiscord: boolean;
}

function useFormToast(state: FormState, okMessage: string) {
  const last = useRef(state);
  useEffect(() => {
    if (state === last.current) return;
    last.current = state;
    if (state.error) toast.error(state.error);
    else if (state.ok) toast.success(state.message || okMessage);
  }, [state, okMessage]);
}

export function ConnectionsForm({ initial, companyId }: { initial: ConnectionsInitial; companyId: string }) {
  const [state, action, pending] = useActionState(saveConnections, {} as FormState);
  const [testState, testAction, testPending] = useActionState(sendTestEmail, {} as FormState);
  const [pubState, pubAction, pubPending] = useActionState(sendPublishTestNow, {} as FormState);
  useFormToast(state, "Connections saved.");
  useFormToast(testState, "Test queued.");
  useFormToast(pubState, "Test sent.");

  return (
    <div className="grid gap-6">
      <form action={action} className="grid gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="resendApiKey">Resend API key (free email)</Label>
          <Input id="resendApiKey" name="resendApiKey" type="password" placeholder={initial.hasResend ? "Saved — paste a new key to replace" : "re_..."} />
          <p className="text-xs text-muted-foreground">
            Free at resend.com (3,000 emails/month). This is the Postmark equivalent: a from-address and a send API. Or use Gmail SMTP with an app password. Without either, waitlist and outreach still queue in Sent. Nightshift will not scrape or invent prospect emails.
          </p>
          {initial.hasResend && (
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input type="checkbox" name="clearResend" value="1" className="size-3.5" />
              Disconnect Resend
            </label>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="smtpHost">SMTP host (optional)</Label>
            <Input id="smtpHost" name="smtpHost" defaultValue={initial.smtpHost} placeholder="smtp.gmail.com" />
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
            <Input id="smtpPass" name="smtpPass" type="password" placeholder={initial.hasSmtpPass ? "Saved — paste to replace" : "Gmail app password"} />
            {initial.hasSmtpPass && (
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input type="checkbox" name="clearSmtp" value="1" className="size-3.5" />
                Clear saved password
              </label>
            )}
          </div>
        </div>
        <div className="grid gap-1.5">
            <Label htmlFor="smtpFrom">From address</Label>
            <Input id="smtpFrom" name="smtpFrom" defaultValue={initial.smtpFrom} placeholder="Your Company <hello@yourdomain.com>" />
            <p className="text-xs text-muted-foreground">
              Shown as the sender. If you leave this blank, Resend uses the company name with noreply@resend.dev.
            </p>
        </div>

        <div className="grid gap-1.5 rounded-xl border border-border p-4">
          <p className="text-sm font-medium">Social &amp; ads — free (no Zapier)</p>
          <p className="text-xs text-muted-foreground">
            Zapier’s Catch Hook is a paid feature. Use Discord or Telegram instead. Posts also stay in Workspace with a one-click Post on X button. X/LinkedIn/Meta APIs themselves are paid — Discord/Telegram is the free live publish path.
          </p>
          <div className="mt-2 grid gap-1.5">
            <Label htmlFor="discordWebhookUrl">Discord webhook</Label>
            <Input
              id="discordWebhookUrl"
              name="discordWebhookUrl"
              defaultValue={initial.discordWebhookUrl}
              placeholder="https://discord.com/api/webhooks/..."
            />
            <p className="text-xs text-muted-foreground">Server settings → Integrations → Webhooks → New webhook. Free.</p>
          </div>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="telegramBotToken">Telegram bot token</Label>
              <Input
                id="telegramBotToken"
                name="telegramBotToken"
                type="password"
                placeholder={initial.hasTelegram ? "Saved — paste a new token to replace" : "from @BotFather"}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="telegramChatId">Telegram chat id</Label>
              <Input id="telegramChatId" name="telegramChatId" defaultValue={initial.telegramChatId} placeholder="123456789" />
            </div>
          </div>
          {initial.hasTelegram && (
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input type="checkbox" name="clearTelegram" value="1" className="size-3.5" />
              Disconnect Telegram
            </label>
          )}
          <p className="text-xs text-muted-foreground">
            Message @BotFather → /newbot, then message your bot and get your chat id from @userinfobot. Free.
          </p>
        </div>

        <div className="grid gap-3 rounded-xl border border-border p-4">
          <p className="text-sm font-medium">Activepieces (free Zapier replacement)</p>
          <p className="text-xs text-muted-foreground">
            In Activepieces: Catch Webhook → copy the <span className="font-medium">Live URL</span> (not /mcp, not /test) → Publish the flow. Authentication stays None. Nightshift POSTs JSON to this URL on every social run.
          </p>
          <div className="grid gap-1.5">
            <Label htmlFor="socialWebhookUrl">Social webhook (Activepieces Live URL)</Label>
            <Input
              id="socialWebhookUrl"
              name="socialWebhookUrl"
              defaultValue={initial.socialWebhookUrl}
              placeholder="https://cloud.activepieces.com/api/v1/webhooks/..."
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="adsWebhookUrl">Ads webhook (optional second flow)</Label>
            <Input id="adsWebhookUrl" name="adsWebhookUrl" defaultValue={initial.adsWebhookUrl} placeholder="https://cloud.activepieces.com/api/v1/webhooks/..." />
          </div>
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

      <div className="grid gap-3 sm:grid-cols-2">
        <form action={testAction} className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-4">
          <input type="hidden" name="id" value={companyId} />
          <p className="min-w-0 flex-1 text-sm text-muted-foreground">Test email to your login address.</p>
          <Button type="submit" size="sm" variant="outline" disabled={testPending}>
            {testPending && <Loader2Icon data-icon="inline-start" className="animate-spin" />}
            Send test email
          </Button>
        </form>
        <form action={pubAction} className="flex flex-wrap items-center gap-3 rounded-xl border border-border p-4">
          <input type="hidden" name="id" value={companyId} />
          <p className="min-w-0 flex-1 text-sm text-muted-foreground">Test Discord / Telegram with a sample post.</p>
          <Button type="submit" size="sm" variant="outline" disabled={pubPending}>
            {pubPending && <Loader2Icon data-icon="inline-start" className="animate-spin" />}
            Send test post
          </Button>
        </form>
      </div>
    </div>
  );
}
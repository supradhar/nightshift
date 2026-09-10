"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Loader2Icon, MailCheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestPasswordReset, resetPassword, type FormState, type ResetRequestState } from "@/lib/reviews/actions";

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState<ResetRequestState, FormData>(requestPasswordReset, {});

  if (state.ok) {
    return (
      <div className="grid gap-3 text-sm">
        <div className="flex items-start gap-2 rounded-lg bg-emerald-500/10 p-3 text-emerald-800 dark:text-emerald-300">
          <MailCheckIcon className="mt-0.5 size-4 shrink-0" />
          <p>If an account exists for that email, a reset link is on its way. It expires in one hour.</p>
        </div>
        {state.devLink && (
          <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">
            Email is in mock mode, so here is the link directly:{" "}
            <Link href={state.devLink} className="break-all underline underline-offset-2">
              {state.devLink}
            </Link>
          </p>
        )}
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-4">
      <div className="grid gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required placeholder="you@business.com" />
      </div>
      {state.error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending} size="lg">
        {pending && <Loader2Icon data-icon="inline-start" className="animate-spin" />}
        Send reset link
      </Button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(resetPassword, {});

  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="token" value={token} />
      <div className="grid gap-1.5">
        <Label htmlFor="password">New password</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} />
        <p className="text-xs text-muted-foreground">At least 8 characters. You will be logged in everywhere else automatically.</p>
      </div>
      {state.error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}{" "}
          <Link href="/forgot" className="underline underline-offset-2">
            Request a new link
          </Link>
        </p>
      )}
      <Button type="submit" disabled={pending} size="lg">
        {pending && <Loader2Icon data-icon="inline-start" className="animate-spin" />}
        Set new password
      </Button>
    </form>
  );
}

"use client";

import { useActionState } from "react";
import { Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { FormState } from "@/lib/reviews/actions";

export function AuthForm({
  action,
  submitLabel,
  next,
  passwordHint,
}: {
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  submitLabel: string;
  next?: string;
  passwordHint?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <form action={formAction} className="grid gap-4">
      {next && <input type="hidden" name="next" value={next} />}
      <div className="grid gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required placeholder="you@business.com" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={submitLabel.toLowerCase().includes("create") ? "new-password" : "current-password"}
          required
          minLength={8}
        />
        {passwordHint && <p className="text-xs text-muted-foreground">{passwordHint}</p>}
      </div>
      {state.error && (
        <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {state.error}
        </p>
      )}
      <Button type="submit" disabled={pending} size="lg">
        {pending && <Loader2Icon data-icon="inline-start" className="animate-spin" />}
        {submitLabel}
      </Button>
    </form>
  );
}

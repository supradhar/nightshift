import Link from "next/link";
import type { Metadata } from "next";
import { Brand } from "@/components/reviews/brand";
import { ForgotPasswordForm } from "@/components/reviews/reset-forms";

export const metadata: Metadata = { title: "Reset your password" };

export default function ForgotPasswordPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/30 px-4 py-10">
      <Brand />
      <div className="mt-6 w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h1 className="text-xl font-semibold tracking-tight">Forgot your password?</h1>
        <p className="mt-1 text-sm text-muted-foreground">Enter your email and we will send a link to set a new one.</p>
        <div className="mt-6">
          <ForgotPasswordForm />
        </div>
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
          Back to log in
        </Link>
      </p>
    </div>
  );
}

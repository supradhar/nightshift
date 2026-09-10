import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signup } from "@/lib/reviews/actions";
import { getCurrentUser } from "@/lib/reviews/auth";
import { AuthForm } from "@/components/reviews/auth-form";
import { Brand } from "@/components/reviews/brand";

export const metadata: Metadata = { title: "Create your free account" };

export default async function SignupPage() {
  if (await getCurrentUser()) redirect("/dashboard");

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/30 px-4 py-10">
      <Brand />
      <div className="mt-6 w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h1 className="text-xl font-semibold tracking-tight">Start collecting reviews</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Free for one location. No card needed. Your QR code is ready in under two minutes.
        </p>
        <div className="mt-6">
          <AuthForm action={signup} submitLabel="Create free account" passwordHint="At least 8 characters." />
        </div>
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
          Log in
        </Link>
      </p>
    </div>
  );
}

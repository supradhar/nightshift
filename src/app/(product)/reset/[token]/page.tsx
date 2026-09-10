import Link from "next/link";
import type { Metadata } from "next";
import { reviews } from "@/lib/reviews/store";
import { Brand } from "@/components/reviews/brand";
import { ResetPasswordForm } from "@/components/reviews/reset-forms";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Set a new password", robots: { index: false } };

export default async function ResetPasswordPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const valid = await reviews.peekPasswordReset(token);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/30 px-4 py-10">
      <Brand />
      <div className="mt-6 w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-sm">
        {valid ? (
          <>
            <h1 className="text-xl font-semibold tracking-tight">Choose a new password</h1>
            <div className="mt-6">
              <ResetPasswordForm token={token} />
            </div>
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold tracking-tight">This link has expired</h1>
            <p className="mt-1 text-sm text-muted-foreground">Reset links work for one hour and can only be used once.</p>
            <Button className="mt-6 w-full" render={<Link href="/forgot" />}>
              Request a new link
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

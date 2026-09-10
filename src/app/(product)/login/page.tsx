import Link from "next/link";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { login } from "@/lib/reviews/actions";
import { getCurrentUser } from "@/lib/reviews/auth";
import { AuthForm } from "@/components/reviews/auth-form";
import { Brand } from "@/components/reviews/brand";
import { NightshiftBrand } from "@/components/nightshift/brand";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : undefined;
  if (await getCurrentUser()) redirect(next ?? "/dashboard");
  const nightshift = next?.startsWith("/nightshift");

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-muted/30 px-4 py-10">
      {nightshift ? <NightshiftBrand /> : <Brand />}
      <div className="mt-6 w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-sm">
        <h1 className="text-xl font-semibold tracking-tight">Welcome back</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {nightshift ? "Log in to see what your agents just finished." : "Log in to see your ratings and feedback."}
        </p>
        <div className="mt-6">
          <AuthForm action={login} submitLabel="Log in" next={next} />
        </div>
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        New here?{" "}
        <Link href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"} className="font-medium text-foreground underline-offset-4 hover:underline">
          Create a free account
        </Link>
        {" · "}
        <Link href="/forgot" className="underline-offset-4 hover:underline">
          Forgot password?
        </Link>
      </p>
    </div>
  );
}

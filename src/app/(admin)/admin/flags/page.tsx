import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { featureFlags } from "@/lib/platform/feature-flags";
import { FlagsConsole } from "@/components/admin/flags-console";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function AdminFlagsPage() {
  const flags = await featureFlags.list();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Feature flags</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Control progressive percentage rollouts and tenant overrides.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href="/admin" />}>
          <ArrowLeftIcon data-icon="inline-start" /> Back to admin
        </Button>
      </div>

      <FlagsConsole initialFlags={flags} />
    </div>
  );
}

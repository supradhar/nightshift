import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { runEnvDoctor } from "@/lib/platform/env-doctor";
import { EnvConsole } from "@/components/admin/env-console";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default function AdminEnvPage() {
  const report = runEnvDoctor();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Environment doctor</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Verify required deployment secrets, database mode, and billing/email readiness.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href="/admin" />}>
          <ArrowLeftIcon data-icon="inline-start" /> Back to admin
        </Button>
      </div>

      <EnvConsole report={report} />
    </div>
  );
}

import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { ComplianceConsole } from "@/components/admin/compliance-console";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default function AdminCompliancePage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Privacy & DSAR compliance</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Generate portable data-subject exports and inspect audit readiness.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href="/admin" />}>
          <ArrowLeftIcon data-icon="inline-start" /> Back to admin
        </Button>
      </div>

      <ComplianceConsole />
    </div>
  );
}

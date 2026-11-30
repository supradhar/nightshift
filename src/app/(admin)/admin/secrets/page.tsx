import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { secretsVault } from "@/lib/engine/advanced/secrets-vault";
import { SecretsConsole } from "@/components/admin/secrets-console";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function AdminSecretsPage() {
  const secrets = await secretsVault.listMasked();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Secrets vault</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage AES-256-GCM encrypted credentials for FlowForge workflow steps.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href="/admin" />}>
          <ArrowLeftIcon data-icon="inline-start" /> Back to admin
        </Button>
      </div>

      <SecretsConsole initialSecrets={secrets} />
    </div>
  );
}

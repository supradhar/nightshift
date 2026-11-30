import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { MIGRATIONS } from "@/lib/db/migrations";
import { getDatabaseDiagnostics } from "@/lib/db/sync";
import { DatabaseConsole } from "@/components/admin/database-console";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function AdminDatabasePage() {
  const diagnostics = await getDatabaseDiagnostics();
  const migrations = MIGRATIONS.map((m) => ({
    id: m.id,
    version: m.version,
    name: m.name,
    description: m.description,
    checksum: m.checksum.slice(0, 12),
    statements: m.upSql.length,
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Database & Neon migrations</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Inspect table parity, export DDL schemas, and sync local JSON data to Neon PostgreSQL.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href="/admin" />}>
          <ArrowLeftIcon data-icon="inline-start" />
          Back to admin
        </Button>
      </div>

      <DatabaseConsole initialDiagnostics={diagnostics} migrations={migrations} />
    </div>
  );
}

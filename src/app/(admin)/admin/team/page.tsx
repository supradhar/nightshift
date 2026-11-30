import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { ADMIN_ROLES, adminTeamStore, listRolePermissions } from "@/lib/admin/rbac";
import { TeamConsole } from "@/components/admin/team-console";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function AdminTeamPage() {
  const operators = await adminTeamStore.list();
  const matrix = Object.fromEntries(ADMIN_ROLES.map((r) => [r, listRolePermissions(r)])) as Record<
    (typeof ADMIN_ROLES)[number],
    ReturnType<typeof listRolePermissions>
  >;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Team & RBAC</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage operator accounts and role permissions across FlowForge, TapReview, and Nightshift.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href="/admin" />}>
          <ArrowLeftIcon data-icon="inline-start" /> Back to admin
        </Button>
      </div>

      <TeamConsole initialOperators={operators} matrix={matrix} />
    </div>
  );
}

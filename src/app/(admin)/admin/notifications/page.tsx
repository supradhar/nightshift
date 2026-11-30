import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { notificationCenter } from "@/lib/platform/notifications";
import { NotificationsDrawer } from "@/components/notifications-drawer";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function AdminNotificationsPage() {
  const data = await notificationCenter.list("admin", { limit: 50 });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">System notifications</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Platform alerts across workflows, billing events, and agent operations.
          </p>
        </div>
        <Button variant="outline" size="sm" render={<Link href="/admin" />}>
          <ArrowLeftIcon data-icon="inline-start" /> Back to admin
        </Button>
      </div>

      <NotificationsDrawer initialItems={data.items} initialUnread={data.unreadCount} />
    </div>
  );
}

"use client";

import { useState } from "react";
import { toast } from "sonner";
import { BellIcon, CheckCheckIcon } from "lucide-react";
import type { NotificationItem } from "@/lib/platform/notifications";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function NotificationsDrawer({
  initialItems,
  initialUnread,
}: {
  initialItems: NotificationItem[];
  initialUnread: number;
}) {
  const [items, setItems] = useState(initialItems);
  const [unread, setUnread] = useState(initialUnread);
  const [busy, setBusy] = useState(false);

  async function markAllRead() {
    setBusy(true);
    try {
      const res = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_read" }),
      });
      if (res.ok) {
        setItems((prev) => prev.map((i) => ({ ...i, read: true })));
        setUnread(0);
        toast.success("All notifications marked read");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2">
            <BellIcon className="size-4" /> Notifications
            {unread > 0 && <Badge>{unread} unread</Badge>}
          </CardTitle>
          <CardDescription>Recent agent runs, billing events, and review alerts.</CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={markAllRead} disabled={busy || unread === 0}>
          <CheckCheckIcon data-icon="inline-start" /> Mark all read
        </Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">Inbox is clear.</p>
        ) : (
          items.map((item) => (
            <div key={item.id} className="rounded-xl border border-border p-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge variant={item.read ? "outline" : "default"}>{item.category}</Badge>
                  <span className="font-medium">{item.title}</span>
                </div>
                <span className="text-xs text-muted-foreground">{item.createdAt.slice(0, 10)}</span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">{item.body}</p>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

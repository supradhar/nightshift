import { createJsonDb } from "@/lib/json-db";
import { newId } from "@/lib/nightshift/ids";

/**
 * Unified in-app notification center for Nightshift, TapReview, and FlowForge events.
 */

export type NotificationCategory = "agent" | "billing" | "security" | "workflow" | "review";
export type NotificationPriority = "low" | "normal" | "high" | "urgent";

export interface NotificationItem {
  id: string;
  userId: string;
  category: NotificationCategory;
  priority: NotificationPriority;
  title: string;
  body: string;
  href?: string;
  read: boolean;
  archived: boolean;
  createdAt: string;
}

export interface NotificationPreferences {
  userId: string;
  mutedCategories: NotificationCategory[];
  quietHoursUtc?: { startHour: number; endHour: number };
}

interface NotificationStoreShape {
  items: NotificationItem[];
  preferences: NotificationPreferences[];
}

const MAX_NOTIFICATIONS = 1000;
const notifDb = createJsonDb<NotificationStoreShape>("notifications.json", () => ({
  items: [],
  preferences: [],
}));

export function isInQuietHours(
  quiet: { startHour: number; endHour: number } | undefined,
  utcHour = new Date().getUTCHours(),
): boolean {
  if (!quiet) return false;
  const { startHour, endHour } = quiet;
  if (startHour === endHour) return false;
  if (startHour < endHour) {
    return utcHour >= startHour && utcHour < endHour;
  }
  // Wraps across midnight UTC (e.g. 22 -> 6).
  return utcHour >= startHour || utcHour < endHour;
}

export const notificationCenter = {
  async push(input: {
    userId: string;
    category: NotificationCategory;
    priority?: NotificationPriority;
    title: string;
    body: string;
    href?: string;
  }): Promise<NotificationItem | null> {
    return notifDb.update((d) => {
      const pref = d.preferences.find((p) => p.userId === input.userId);
      const priority = input.priority ?? "normal";
      if (pref?.mutedCategories.includes(input.category) && priority !== "urgent") {
        return null;
      }
      const item: NotificationItem = {
        id: newId("ntf"),
        userId: input.userId,
        category: input.category,
        priority,
        title: input.title.trim(),
        body: input.body.trim(),
        href: input.href,
        read: false,
        archived: false,
        createdAt: new Date().toISOString(),
      };
      d.items.unshift(item);
      if (d.items.length > MAX_NOTIFICATIONS) d.items.length = MAX_NOTIFICATIONS;
      return item;
    });
  },

  async list(
    userId: string,
    opts?: { unreadOnly?: boolean; category?: NotificationCategory; limit?: number },
  ): Promise<{ items: NotificationItem[]; unreadCount: number }> {
    const d = await notifDb.read();
    const userItems = d.items.filter((i) => i.userId === userId && !i.archived);
    const unreadCount = userItems.filter((i) => !i.read).length;
    const filtered = userItems.filter((i) => {
      if (opts?.unreadOnly && i.read) return false;
      if (opts?.category && i.category !== opts.category) return false;
      return true;
    });
    return {
      items: filtered.slice(0, opts?.limit ?? 50),
      unreadCount,
    };
  },

  async markRead(userId: string, id?: string): Promise<number> {
    return notifDb.update((d) => {
      let count = 0;
      for (const item of d.items) {
        if (item.userId !== userId) continue;
        if (!id || item.id === id) {
          if (!item.read) {
            item.read = true;
            count += 1;
          }
        }
      }
      return count;
    });
  },

  async archive(userId: string, id: string): Promise<boolean> {
    return notifDb.update((d) => {
      const item = d.items.find((i) => i.userId === userId && i.id === id);
      if (!item) return false;
      item.archived = true;
      return true;
    });
  },

  async savePreferences(pref: NotificationPreferences): Promise<NotificationPreferences> {
    return notifDb.update((d) => {
      const idx = d.preferences.findIndex((p) => p.userId === pref.userId);
      if (idx >= 0) d.preferences[idx] = pref;
      else d.preferences.push(pref);
      return pref;
    });
  },
};

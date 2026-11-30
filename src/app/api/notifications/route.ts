import { error, handleError, json } from "@/lib/api";
import { getCurrentUser } from "@/lib/reviews/auth";
import { notificationCenter, type NotificationCategory } from "@/lib/platform/notifications";
import { v } from "@/lib/platform/validation";

export const dynamic = "force-dynamic";

const ActionSchema = v.union(
  v.object({
    action: v.literal("mark_read"),
    id: v.string().trim().optional(),
  }),
  v.object({
    action: v.literal("archive"),
    id: v.string().trim().min(1),
  }),
);

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return error("Sign in required", 401);

  const url = new URL(request.url);
  const unreadOnly = url.searchParams.get("unreadOnly") === "1";
  const category = (url.searchParams.get("category") ?? undefined) as NotificationCategory | undefined;

  const data = await notificationCenter.list(user.id, { unreadOnly, category, limit: 50 });
  return json(data);
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return error("Sign in required", 401);

  try {
    const body = ActionSchema.parse(await request.json());
    if (body.action === "mark_read") {
      const updated = await notificationCenter.markRead(user.id, body.id);
      return json({ ok: true, updated });
    }
    const archived = await notificationCenter.archive(user.id, body.id);
    if (!archived) return error("Notification not found", 404);
    return json({ ok: true });
  } catch (err) {
    return handleError(err);
  }
}

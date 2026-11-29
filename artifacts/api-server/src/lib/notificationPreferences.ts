import { eq } from "drizzle-orm";
import { db } from "@workspace/db";
import { notificationSettings } from "@workspace/db/schema";

export type NotificationCategory = "likes" | "comments" | "follows" | "messages";

export const DEFAULT_NOTIFICATION_SETTINGS = {
  likes: true,
  comments: true,
  follows: true,
  messages: true,
};

const preferenceColumns = {
  likes: notificationSettings.likes,
  comments: notificationSettings.comments,
  follows: notificationSettings.follows,
  messages: notificationSettings.messages,
};

export async function getNotificationPreferences(userId: string) {
  const [saved] = await db
    .select({
      likes: notificationSettings.likes,
      comments: notificationSettings.comments,
      follows: notificationSettings.follows,
      messages: notificationSettings.messages,
    })
    .from(notificationSettings)
    .where(eq(notificationSettings.userId, userId))
    .limit(1);
  return { ...DEFAULT_NOTIFICATION_SETTINGS, ...saved };
}

export async function isNotificationEnabled(
  userId: string,
  category: NotificationCategory,
) {
  const [saved] = await db
    .select({ enabled: preferenceColumns[category] })
    .from(notificationSettings)
    .where(eq(notificationSettings.userId, userId))
    .limit(1);
  return saved?.enabled ?? true;
}

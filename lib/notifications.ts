import { proxyPath } from "./fetcher";

// ---------- DTO های بک‌اند ----------

// GET /api/notifications → PagedResult<NotificationDto>
export type NotificationItem = {
  id: number;
  type: number;
  typeText: string;
  title: string;
  body: string;
  dataJson: string | null;
  isRead: boolean;
  readAt: string | null;
  sentAt: string | null;
  createdAt: string;
};

// GET /api/notifications/unread-count → { count }
export type UnreadCount = { count: number };

// GET/PUT /api/notifications/preferences
export type NotificationPreferences = {
  pushEnabled: boolean;
  emailEnabled: boolean;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
};

export const NOTIFICATIONS_PAGE_SIZE = 20;

// ---------- کلیدهای SWR ----------
// نکته: کلید unread-count همان کلیدی است که زنگ هدر هم استفاده می‌کند؛
// با mutate همین کلید، شمارنده‌ی هدر هم به‌روز می‌شود.

export const notificationsKeys = {
  unreadCount: proxyPath("notifications/unread-count"),
  list: (page: number, unreadOnly: boolean) =>
    proxyPath(`notifications?page=${page}&pageSize=${NOTIFICATIONS_PAGE_SIZE}&unreadOnly=${unreadOnly}`),
  preferences: proxyPath("notifications/preferences"),
};

export const SOCIAL_NOTIFICATION_LABELS: Record<number, string> = {
  14: "پیگیری جدید",
  15: "درخواست پیگیری",
  16: "پذیرش درخواست پیگیری",
  17: "پسندیدن پست",
  18: "نظر جدید روی پست",
};

export function isNotificationsKey(key: unknown): boolean {
  return typeof key === "string" && key.startsWith(proxyPath("notifications"));
}

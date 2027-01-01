import { ApiError } from "./errors";
import { apiFetcher, proxyPath } from "./fetcher";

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

// GET /api/notifications/preview?limit=5
export type NotificationPreviewItem = {
  id: number;
  type: number | string;
  typeText: string;
  title: string;
  shortMessage: string;
  icon: string;
  isRead: boolean;
  targetUrl: string | null;
  createdAt: string;
};

export type NotificationsPreview = {
  unreadCount: number;
  items: NotificationPreviewItem[];
};

function parseNotificationsPreview(value: unknown): NotificationsPreview {
  if (!value || typeof value !== "object") throw new ApiError(502, "پاسخ پیش‌نمایش اعلان‌ها معتبر نیست.");
  const record = value as Record<string, unknown>;
  if (typeof record.unreadCount !== "number" || !Number.isFinite(record.unreadCount) || !Array.isArray(record.items)) {
    throw new ApiError(502, "پاسخ پیش‌نمایش اعلان‌ها معتبر نیست.");
  }
  const items: NotificationPreviewItem[] = record.items.map((raw) => {
    if (!raw || typeof raw !== "object") throw new ApiError(502, "پاسخ پیش‌نمایش اعلان‌ها معتبر نیست.");
    const item = raw as Record<string, unknown>;
    if (typeof item.id !== "number" || !Number.isFinite(item.id)) throw new ApiError(502, "پاسخ پیش‌نمایش اعلان‌ها معتبر نیست.");
    const nullableString = (value: unknown) => (typeof value === "string" ? value : null);
    return {
      id: item.id,
      type: typeof item.type === "number" || typeof item.type === "string" ? item.type : 0,
      typeText: typeof item.typeText === "string" ? item.typeText : "",
      title: typeof item.title === "string" ? item.title : "",
      shortMessage: typeof item.shortMessage === "string" ? item.shortMessage : "",
      icon: typeof item.icon === "string" ? item.icon : "system",
      isRead: item.isRead === true,
      targetUrl: nullableString(item.targetUrl),
      createdAt: typeof item.createdAt === "string" ? item.createdAt : "",
    };
  });
  return { unreadCount: record.unreadCount, items };
}

export async function fetchNotificationsPreview(key: string): Promise<NotificationsPreview> {
  return parseNotificationsPreview(await apiFetcher<unknown>(key));
}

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

export const NOTIFICATIONS_MARK_ALL_READ = "notifications/mark-all-read";

export const notificationsKeys = {
  unreadCount: proxyPath("notifications/unread-count"),
  preview: proxyPath("notifications/preview?limit=5"),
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

"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR, { mutate } from "swr";
import { Notice } from "@/components/notice";
import { useToast } from "@/components/toast/toast-provider";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/ui/state-views";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate } from "@/lib/fetcher";
import { formatDateTime, formatCount, parseApiDateTime } from "@/lib/format";
import {
  SOCIAL_NOTIFICATION_LABELS,
  isNotificationsKey,
  notificationsKeys,
  type NotificationItem,
  type UnreadCount,
} from "@/lib/notifications";
import "./notifications.css";

// Paged<NotificationItem> محلی همین ماژول تا lib/types.ts دست نخورد
type PagedNotifications = {
  items: NotificationItem[];
  total: number;
  page: number;
  pageSize: number;
};

async function refreshUnreadCount(): Promise<void> {
  await mutate(notificationsKeys.unreadCount);
}

export function NotificationsView() {
  const toast = useToast();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState<string | null>(null);
  const [markingId, setMarkingId] = useState<number | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const listKey = notificationsKeys.list(page, unreadOnly);
  const { data, error: loadError, isLoading, mutate: reloadList } = useSWR<PagedNotifications>(listKey, apiFetcher);
  const { data: unread } = useSWR<UnreadCount>(notificationsKeys.unreadCount, apiFetcher);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const unreadCount = unread?.count ?? 0;

  async function markRead(id: number) {
    if (markingId !== null) return;
    setMarkingId(id);
    setActionError(null);
    try {
      await apiMutate(`notifications/${id}/read`, {});
      await Promise.all([mutate(listKey), refreshUnreadCount()]);
    } catch (caught) {
      const message = errorMessage(caught);
      setActionError(message);
      toast.error(message);
    } finally {
      setMarkingId(null);
    }
  }

  async function markAllRead() {
    setMarkingAll(true);
    setActionError(null);
    try {
      await apiMutate("notifications/read-all", {});
      // همه‌ی کلیدهای اعلان (لیست هر دو تب + شمارنده‌ی زنگ هدر) تازه می‌شوند
      await Promise.all([mutate(isNotificationsKey), refreshUnreadCount()]);
      toast.success("همه‌ی اعلان‌ها خوانده شد.");
    } catch (caught) {
      const message = errorMessage(caught);
      setActionError(message);
      toast.error(message);
    } finally {
      setMarkingAll(false);
    }
  }

  function switchTab(next: boolean) {
    setUnreadOnly(next);
    setPage(1);
    setActionError(null);
  }

  return (
    <section className="stack" aria-labelledby="notifications-title">
      <div className="notif-toolbar">
        <div className="tabs" role="group" aria-label="فیلتر اعلان‌ها">
          <button type="button" className="tab" aria-pressed={!unreadOnly} onClick={() => switchTab(false)}>
            همه
          </button>
          <button type="button" className="tab" aria-pressed={unreadOnly} onClick={() => switchTab(true)}>
            خوانده‌نشده {unreadCount > 0 ? `(${formatCount(unreadCount)})` : ""}
          </button>
        </div>
        <button
          type="button"
          className="btn btn-ghost"
          disabled={markingAll || unreadCount === 0}
          onClick={markAllRead}
        >
          {markingAll ? "در حال ثبت…" : "خواندن همه"}
        </button>
      </div>

      {actionError ? <Notice tone="error">{actionError}</Notice> : null}
      {isLoading ? <ListSkeleton rows={4} label="در حال بارگذاری اعلان‌ها…" /> : null}
      {loadError ? <ErrorState error={loadError} onRetry={() => void reloadList()} /> : null}

      {data && data.items.length === 0 ? (
        unreadOnly ? (
          <EmptyState
            title="همه‌ی اعلان‌ها را خوانده‌اید"
            description="اعلان خوانده‌نشده‌ای باقی نمانده است."
            action={
              <button type="button" className="btn btn-ghost" onClick={() => switchTab(false)}>
                نمایش همه‌ی اعلان‌ها
              </button>
            }
          />
        ) : (
          <EmptyState
            title="هنوز اعلانی ندارید"
            description="پس از رزرو، پیوستن به بازی یا پاسخ پشتیبانی، اعلان‌ها اینجا نمایش داده می‌شوند."
            action={
              <Link className="btn btn-primary" href="/dashboard">
                رفتن به داشبورد
              </Link>
            }
          />
        )
      ) : null}

      {data && data.items.length > 0 ? (
        <ul className="notif-list">
          {data.items.map((item) => {
            const dateText = formatDateTime(parseApiDateTime(item.createdAt));
            return (
              <li key={item.id}>
                {item.isRead ? (
                  <div className="notif-item" data-read="true">
                    <span className="notif-dot" aria-hidden="true" />
                    <span className="notif-body">
                      <span className="notif-title">
                        {item.title}
                        <span className="badge badge-neutral">{SOCIAL_NOTIFICATION_LABELS[item.type] || item.typeText}</span>
                      </span>
                      <p className="notif-text">{item.body}</p>
                      <time className="notif-date" dateTime={item.createdAt}>{dateText}</time>
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="notif-item"
                    data-read="false"
                    onClick={() => markRead(item.id)}
                    disabled={markingId !== null}
                    aria-label={`خواندن اعلان: ${item.title}`}
                  >
                    <span className="notif-dot" aria-hidden="true" />
                    <span className="notif-body">
                      <span className="notif-title">
                        {item.title}
                        <span className="badge badge-info">{SOCIAL_NOTIFICATION_LABELS[item.type] || item.typeText}</span>
                      </span>
                      <p className="notif-text">{item.body}</p>
                      <time className="notif-date" dateTime={item.createdAt}>{dateText}</time>
                    </span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}

      {data && totalPages > 1 ? (
        <nav className="notif-pagination" aria-label="صفحه‌بندی اعلان‌ها">
          <button type="button" onClick={() => setPage((current) => current - 1)} disabled={page <= 1}>
            قبلی
          </button>
          <span>
            صفحه {formatCount(page)} از {formatCount(totalPages)}
          </span>
          <button type="button" onClick={() => setPage((current) => current + 1)} disabled={page >= totalPages}>
            بعدی
          </button>
        </nav>
      ) : null}
    </section>
  );
}

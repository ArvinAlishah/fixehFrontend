"use client";

import Link from "next/link";
import useSWR from "swr";
import { Icon } from "./icons";
import { apiFetcher, proxyPath } from "@/lib/fetcher";

// زنگ اعلان‌ها: تعداد خوانده‌نشده را هر ۶۰ ثانیه به‌روز می‌کند و به صفحه‌ی اعلان‌ها وصل است.
export function NotificationBell() {
  const { data, isLoading, error } = useSWR<{ count: number }>(proxyPath("notifications/unread-count"), apiFetcher, {
    refreshInterval: 60_000,
    revalidateOnFocus: true,
  });

  const count = data?.count ?? 0;

  return (
    <Link
      href="/notifications"
      className="icon-btn bell-btn"
      aria-busy={isLoading || undefined}
      title={error ? "شمارنده‌ی اعلان‌ها در دسترس نیست" : undefined}
      aria-label={
        error
          ? "اعلان‌ها (شمارنده در دسترس نیست)"
          : count > 0
            ? `اعلان‌ها (${count} خوانده‌نشده)`
            : "اعلان‌ها"
      }
    >
      <Icon name="bell" />
      {count > 0 ? (
        <span className="bell-badge" aria-hidden="true">
          {count > 99 ? "۹۹+" : new Intl.NumberFormat("fa-IR").format(count)}
        </span>
      ) : null}
    </Link>
  );
}

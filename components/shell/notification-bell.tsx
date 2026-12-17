"use client";

import Link from "next/link";
import useSWR from "swr";
import { Icon } from "./icons";
import { apiFetcher, proxyPath } from "@/lib/fetcher";

// زنگ اعلان‌ها در نوار بالایی: همیشه در همه‌ی صفحه‌ها؛ شمارش خوانده‌نشده فقط برای کاربر واردشده
export function NotificationBell({ isSignedIn }: { isSignedIn: boolean }) {
  const { data } = useSWR<{ count: number }>(
    isSignedIn ? proxyPath("notifications/unread-count") : null,
    apiFetcher,
    { refreshInterval: 60_000, revalidateOnFocus: true },
  );
  const unread = data?.count ?? 0;
  const hasUnread = unread > 0;
  const label = hasUnread
    ? `اعلان‌ها (${new Intl.NumberFormat("fa-IR").format(unread)} خوانده‌نشده)`
    : "اعلان‌ها";

  return (
    <Link
      href="/notifications"
      className="top-bar-bell"
      aria-label={label}
      title={label}
    >
      <Icon name="bell" size={20} />
      {hasUnread ? (
        <span className="top-bar-bell-badge" aria-hidden="true">
          {unread > 99 ? "۹۹+" : new Intl.NumberFormat("fa-IR").format(unread)}
        </span>
      ) : null}
    </Link>
  );
}

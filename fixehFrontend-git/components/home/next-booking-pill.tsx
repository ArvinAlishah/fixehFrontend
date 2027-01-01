"use client";

import Link from "next/link";
import useSWR from "swr";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { addDaysToKey, formatTime, parseApiDateTime, toDateKey } from "@/lib/format";
import { UPCOMING_BOOKING_STATUSES } from "@/lib/labels";
import type { Booking } from "@/lib/types";

function ArrowLeft() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5M11 6l-6 6 6 6" />
    </svg>
  );
}

// قرص «بازی بعدی» زیر تیتر صفحه‌ی اصلی؛ فقط برای کاربر واردشده با رزرو نزدیک نمایش داده می‌شود.
export function NextBookingPill({ isSignedIn }: { isSignedIn: boolean }) {
  const { data } = useSWR<Booking[]>(isSignedIn ? proxyPath("bookings/mine") : null, apiFetcher, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });

  if (!isSignedIn || !data?.length) return null;

  const now = Date.now();
  const horizon = now + 24 * 60 * 60 * 1000;
  const next = data
    .filter((booking) => UPCOMING_BOOKING_STATUSES.includes(booking.status))
    .map((booking) => ({ booking, start: parseApiDateTime(booking.startTime) }))
    .filter(({ start }) => {
      const time = start.getTime();
      return time > now && time <= horizon;
    })
    .sort((a, b) => a.start.getTime() - b.start.getTime())[0];

  if (!next) return null;

  const todayKey = toDateKey(new Date());
  const startKey = toDateKey(next.start);
  const dayLabel =
    startKey === todayKey
      ? "امروز"
      : startKey === addDaysToKey(todayKey, 1)
        ? "فردا"
        : new Intl.DateTimeFormat("fa-IR", { calendar: "persian", timeZone: "Asia/Tehran", day: "numeric", month: "long" }).format(next.start);

  return (
    <Link href={`/bookings/${next.booking.id}`} className="fx-next-booking">
      <span className="fx-next-booking-label">بازی بعدی:</span>
      <span className="fx-next-booking-value">
        {next.booking.clubName} · {dayLabel} {formatTime(next.start)}
      </span>
      <span className="fx-next-booking-arrow"><ArrowLeft /></span>
    </Link>
  );
}

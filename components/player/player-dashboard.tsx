"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { Notice } from "../notice";
import { PlayerBookingCard } from "./player-booking-card";
import { PlayerKpiCard } from "./player-kpi-card";
import { PlayerNextSession } from "./player-next-session";
import { ApiError, errorMessage } from "@/lib/errors";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { formatDateTime, formatPrice, parseApiDateTime } from "@/lib/format";
import { BookingStatus, UPCOMING_BOOKING_STATUSES } from "@/lib/labels";
import type { Booking } from "@/lib/types";
import "./player.css";

type HistoryFilter = "all" | "upcoming" | "pending" | "past";

const HISTORY_FILTERS: { value: HistoryFilter; label: string }[] = [
  { value: "all", label: "همه رزروها" },
  { value: "upcoming", label: "پیش‌رو" },
  { value: "pending", label: "در انتظار پرداخت" },
  { value: "past", label: "گذشته" },
];

const PLAYED_OR_PLANNED_STATUSES: number[] = [
  BookingStatus.PendingPayment,
  BookingStatus.Confirmed,
  BookingStatus.CheckedIn,
  BookingStatus.Completed,
];

function startTimeOf(booking: Booking) {
  return parseApiDateTime(booking.startTime).getTime();
}

function matchesFilter(booking: Booking, filter: HistoryFilter) {
  switch (filter) {
    case "upcoming":
      return UPCOMING_BOOKING_STATUSES.includes(booking.status);
    case "pending":
      return booking.status === BookingStatus.PendingPayment;
    case "past":
      return !UPCOMING_BOOKING_STATUSES.includes(booking.status);
    default:
      return true;
  }
}

export function PlayerDashboard() {
  const { data, error, isLoading } = useSWR<Booking[]>(proxyPath("bookings/mine"), apiFetcher);
  const [filter, setFilter] = useState<HistoryFilter>("all");

  const stats = useMemo(() => {
    const bookings = data ?? [];
    const now = new Date();

    const upcoming = bookings
      .filter((booking) => UPCOMING_BOOKING_STATUSES.includes(booking.status) && startTimeOf(booking) > now.getTime())
      .sort((a, b) => startTimeOf(a) - startTimeOf(b));

    const monthCount = bookings.filter((booking) => {
      if (!PLAYED_OR_PLANNED_STATUSES.includes(booking.status)) return false;
      const startsAt = parseApiDateTime(booking.startTime);
      return startsAt.getFullYear() === now.getFullYear() && startsAt.getMonth() === now.getMonth();
    }).length;

    const pending = bookings.filter((booking) => booking.status === BookingStatus.PendingPayment);
    const pendingAmount = pending.reduce((sum, booking) => sum + Math.max(0, booking.totalPrice - booking.paidByBooker), 0);

    return {
      total: bookings.length,
      monthCount,
      nextBooking: upcoming[0] ?? null,
      pendingCount: pending.length,
      pendingAmount,
    };
  }, [data]);

  const visibleBookings = (data ?? []).filter((booking) => matchesFilter(booking, filter));
  const isSessionExpired = error instanceof ApiError && error.status === 401;
  const isReady = !isLoading && !error;

  return (
    <div className="player-dashboard">
      {isSessionExpired ? (
        <Notice tone="error">
          نشست شما پایان یافته است. <Link href="/login?next=/dashboard">دوباره وارد شوید</Link>
        </Notice>
      ) : error ? (
        <Notice tone="error">{errorMessage(error)}</Notice>
      ) : null}

      <section className="player-kpis" aria-label="خلاصه وضعیت بازیکن">
        <PlayerKpiCard
          label="بازی‌های این ماه"
          value={`${stats.monthCount.toLocaleString("fa-IR")} بازی`}
          hint="رزروهای فعال و انجام‌شده"
          icon="activity"
          tone="primary"
        />
        <PlayerKpiCard
          label="سانس بعدی"
          value={stats.nextBooking ? formatDateTime(parseApiDateTime(stats.nextBooking.startTime)) : "ثبت نشده"}
          hint={stats.nextBooking ? stats.nextBooking.clubName : "هنوز رزروی ندارید"}
          icon="clock"
          tone="info"
        />
        <PlayerKpiCard
          label="در انتظار پرداخت"
          value={formatPrice(stats.pendingAmount)}
          hint={`${stats.pendingCount.toLocaleString("fa-IR")} رزرو نیازمند پرداخت`}
          icon="wallet"
          tone="warning"
        />
        <PlayerKpiCard
          label="کل رزروها"
          value={stats.total.toLocaleString("fa-IR")}
          hint="از ابتدای حضور در فیکسه"
          icon="users"
        />
      </section>

      {isLoading ? (
        <p className="muted" role="status">
          در حال دریافت رزروها…
        </p>
      ) : null}

      {isReady ? <PlayerNextSession booking={stats.nextBooking} /> : null}

      <section className="player-history" aria-labelledby="player-history-heading">
        <div className="player-history-head">
          <div className="stack-sm">
            <h2 id="player-history-heading" className="h4">
              تاریخچه رزروها
            </h2>
            <p className="small muted">وضعیت پرداخت، جزئیات و لغو رزروهای خود را ببینید.</p>
          </div>
          <div className="tabs" role="group" aria-label="فیلتر تاریخچه رزروها">
            {HISTORY_FILTERS.map((item) => (
              <button
                key={item.value}
                type="button"
                className="tab"
                aria-pressed={filter === item.value}
                onClick={() => setFilter(item.value)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {isReady && visibleBookings.length === 0 ? (
          <div className="empty-state">
            <p className="muted">رزروی در این فیلتر وجود ندارد.</p>
          </div>
        ) : null}

        {visibleBookings.length > 0 ? (
          <ul className="player-list">
            {visibleBookings.map((booking) => (
              <li key={booking.id}>
                <PlayerBookingCard booking={booking} />
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { Notice } from "../notice";
import { PlayerBookingCard } from "./player-booking-card";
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

type PlayerBookingsState = {
  bookings: Booking[];
  stats: {
    total: number;
    monthCount: number;
    nextBooking: Booking | null;
    pendingCount: number;
    pendingAmount: number;
  };
  error: unknown;
  isLoading: boolean;
  isSessionExpired: boolean;
  isReady: boolean;
};

// کلید SWR همان bookings/mine مشترک است؛ هیچ جای دیگری دوباره آن را fetch نمی‌کند.
export function usePlayerBookings(): PlayerBookingsState {
  const { data, error, isLoading } = useSWR<Booking[]>(proxyPath("bookings/mine"), apiFetcher);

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

  return {
    bookings: data ?? [],
    stats,
    error,
    isLoading,
    isSessionExpired: error instanceof ApiError && error.status === 401,
    isReady: !isLoading && !error,
  };
}

export function PlayerBookingsSection({ state }: { state: PlayerBookingsState }) {
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const { bookings, error, isLoading, isSessionExpired, isReady } = state;
  const visibleBookings = bookings.filter((booking) => matchesFilter(booking, filter));

  return (
    <section className="player-history" aria-labelledby="player-history-heading">
      {isSessionExpired ? (
        <Notice tone="error">
          نشست شما پایان یافته است. <Link href="/login?next=/dashboard">دوباره وارد شوید</Link>
        </Notice>
      ) : error ? (
        <Notice tone="error">{errorMessage(error)}</Notice>
      ) : null}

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

      {isLoading ? (
        <p className="muted" role="status">
          در حال دریافت رزروها…
        </p>
      ) : null}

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
  );
}

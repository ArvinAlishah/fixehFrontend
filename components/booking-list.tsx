"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { PlayerBookingCard } from "./player/player-booking-card";
import { Notice } from "./notice";
import { ApiError, errorMessage } from "@/lib/errors";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { UPCOMING_BOOKING_STATUSES } from "@/lib/labels";
import type { Booking } from "@/lib/types";

type BookingTab = "upcoming" | "past";

const TABS: { value: BookingTab; label: string }[] = [
  { value: "upcoming", label: "پیش‌رو" },
  { value: "past", label: "گذشته" },
];

export function BookingList() {
  const [tab, setTab] = useState<BookingTab>("upcoming");
  const { data, error, isLoading } = useSWR<Booking[]>(proxyPath("bookings/mine"), apiFetcher);

  const visibleBookings = (data ?? []).filter((booking) => {
    const isUpcoming = UPCOMING_BOOKING_STATUSES.includes(booking.status);
    return tab === "upcoming" ? isUpcoming : !isUpcoming;
  });

  const isSessionExpired = error instanceof ApiError && error.status === 401;

  return (
    <div className="stack-xl">
      <div className="tabs" role="group" aria-label="فیلتر رزروها">
        {TABS.map((item) => (
          <button
            key={item.value}
            type="button"
            className="tab"
            aria-pressed={tab === item.value}
            onClick={() => setTab(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <p className="muted" role="status">
          در حال دریافت رزروها…
        </p>
      ) : null}

      {isSessionExpired ? (
        <Notice tone="error">
          نشست شما پایان یافته است. <Link href="/login?next=/bookings">دوباره وارد شوید</Link>
        </Notice>
      ) : error ? (
        <Notice tone="error">{errorMessage(error)}</Notice>
      ) : null}

      {!isLoading && !error && visibleBookings.length === 0 ? (
        <div className="empty-state">
          <h2 className="h4">{tab === "upcoming" ? "رزرو پیش‌رویی ندارید" : "رزرو گذشته‌ای ثبت نشده است"}</h2>
          <p className="muted">
            <Link href="/clubs">باشگاه‌ها را ببینید</Link> و زمین مورد نظرتان را رزرو کنید.
          </p>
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
    </div>
  );
}

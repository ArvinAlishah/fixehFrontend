"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import { ErrorState } from "@/components/ui/state-views";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";
import { BookingStatusBadge } from "@/components/status-badge";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import {
  addDaysToKey,
  formatCount,
  formatDateTime,
  formatPrice,
  formatTime,
  parseApiDateTime,
  toDateKey,
} from "@/lib/format";
import { BOOKING_STATUS, BookingStatus, CANCELLABLE_BOOKING_STATUSES } from "@/lib/labels";
import { useOwnerDashboard } from "@/lib/owner-hooks";
import type { Booking } from "@/lib/types";

const DEFAULT_RANGE_DAYS = 6;
const STATUS_OPTIONS = Object.entries(BOOKING_STATUS).map(([value, meta]) => ({
  value,
  label: meta.label,
}));

type Feedback = { tone: "success" | "error"; text: string };

export function BookingManager() {
  const {
    data: dashboard,
    error: dashboardError,
    isLoading: isDashboardLoading,
    mutate: mutateDashboard,
  } = useOwnerDashboard();
  const clubId = dashboard?.clubId ?? null;

  const [fromDate, setFromDate] = useState(() => toDateKey(new Date()));
  const [toDate, setToDate] = useState(() => addDaysToKey(toDateKey(new Date()), DEFAULT_RANGE_DAYS));
  const [status, setStatus] = useState("");
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  // سرور تاریخ پایانی را کامل (تا پایان همان روز به وقت باشگاه) در بازه لحاظ می‌کند.
  const query = new URLSearchParams({
    from: fromDate,
    to: toDate,
  });
  if (status) query.set("status", status);

  const bookingsKey = clubId === null ? null : proxyPath(`bookings/club/${clubId}?${query.toString()}`);
  const { data: bookings, error, isLoading, mutate } = useSWR<Booking[]>(bookingsKey, apiFetcher);

  if (dashboardError) {
    return (
      <ErrorState
        error={dashboardError}
        onRetry={() => {
          void mutateDashboard();
        }}
        retryLabel="دوباره تلاش کنید"
      />
    );
  }
  if (isDashboardLoading) return <p className="muted" role="status">در حال دریافت اطلاعات…</p>;

  if (clubId === null) {
    return (
      <div className="empty-state stack-sm">
        <h2 className="h4">ابتدا باشگاه خود را ثبت کنید</h2>
        <p className="muted">رزروهای زمین‌ها پس از ثبت باشگاه نمایش داده می‌شوند.</p>
        <div>
          <Link className="btn btn-primary" href="/panel/club">
            ثبت باشگاه
          </Link>
        </div>
      </div>
    );
  }

  const runBookingAction = async (booking: Booking, path: string, successText: string) => {
    setPendingId(booking.id);
    setFeedback(null);
    try {
      await apiMutate(path);
      await mutate();
      setFeedback({ tone: "success", text: successText });
    } catch (caught) {
      setFeedback({ tone: "error", text: errorMessage(caught) });
    } finally {
      setPendingId(null);
    }
  };

  const checkIn = (booking: Booking) =>
    runBookingAction(booking, `bookings/${booking.id}/check-in`, `حضور ${booking.bookerName} ثبت شد.`);

  const cancelByClub = (booking: Booking) => {
    if (!window.confirm("این رزرو لغو شود؟ بازپرداخت کامل به رزروکننده انجام می‌شود و برای باشگاه امتیاز منفی ثبت می‌شود.")) {
      return;
    }
    return runBookingAction(booking, `bookings/${booking.id}/club-cancel`, "رزرو لغو شد.");
  };

  const isRangeInvalid = toDate < fromDate;

  return (
    <div className="stack">
      <div className="filter-bar">
        <div className="field">
          <label htmlFor="bookings-from">از تاریخ</label>
          <JalaliDatePicker
            id="bookings-from"
            value={fromDate}
            max={toDate}
            onChange={(value) => value && setFromDate(value)}
          />
        </div>
        <div className="field">
          <label htmlFor="bookings-to">تا تاریخ</label>
          <JalaliDatePicker
            id="bookings-to"
            value={toDate}
            min={fromDate}
            onChange={(value) => value && setToDate(value)}
          />
        </div>
        <div className="field">
          <label htmlFor="bookings-status">وضعیت</label>
          <select id="bookings-status" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">همه وضعیت‌ها</option>
            {STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {isRangeInvalid ? <Notice tone="error">تاریخ پایان باید بعد از تاریخ شروع باشد.</Notice> : null}
      {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}
      {error ? (
        <ErrorState
          error={error}
          onRetry={() => {
            void mutate();
          }}
          retryLabel="دوباره تلاش کنید"
        />
      ) : null}
      {isLoading ? <p className="muted" role="status">در حال دریافت رزروها…</p> : null}

      {bookings && bookings.length === 0 ? (
        <div className="empty-state">
          <p className="muted">رزروی در این بازه پیدا نشد.</p>
        </div>
      ) : null}

      {bookings && bookings.length > 0 ? (
        <>
          <p className="muted small">{formatCount(bookings.length)} رزرو</p>
          <ul className="booking-list">
            {bookings.map((booking) => {
              const isPending = pendingId === booking.id;
              return (
                <li key={booking.id} className="booking-item">
                  <div className="stack-sm">
                    <strong>{booking.courtName}</strong>
                    <span className="small muted">
                      {formatDateTime(parseApiDateTime(booking.startTime))} تا{" "}
                      {formatTime(parseApiDateTime(booking.endTime))}
                    </span>
                    <span className="small">رزروکننده: {booking.bookerName}</span>
                  </div>
                  <div className="stack-sm align-end">
                    <BookingStatusBadge status={booking.status} />
                    <span className="price">{formatPrice(booking.totalPrice)}</span>
                    <span className="small muted">پرداخت‌شده: {formatPrice(booking.paidByBooker)}</span>
                    <div className="booking-actions">
                      {booking.status === BookingStatus.Confirmed ? (
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => checkIn(booking)}
                          disabled={isPending}
                        >
                          ثبت حضور
                        </button>
                      ) : null}
                      {CANCELLABLE_BOOKING_STATUSES.includes(booking.status) ? (
                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={() => cancelByClub(booking)}
                          disabled={isPending}
                        >
                          لغو توسط باشگاه
                        </button>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
    </div>
  );
}

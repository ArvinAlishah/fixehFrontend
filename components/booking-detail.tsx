"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { BookingStatusBadge } from "./status-badge";
import { Notice } from "./notice";
import { ApiError, errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { formatDateTime, formatPrice, formatTime, parseApiDateTime } from "@/lib/format";
import { BookingStatus, CANCELLABLE_BOOKING_STATUSES } from "@/lib/labels";
import type { Booking, CancelResult, PayResult } from "@/lib/types";

type BookingDetailProps = { bookingId: number };

export function BookingDetail({ bookingId }: BookingDetailProps) {
  const { data: booking, error, isLoading, mutate } = useSWR<Booking>(
    proxyPath(`bookings/${bookingId}`),
    apiFetcher,
  );
  const payFailed = useSearchParams().get("pay") === "failed";
  const [isActing, setIsActing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  // زمان فعلی بعد از mount و با تیک دوره‌ای به‌روز می‌شود تا رندر سرور و مرورگر یکی باشد و مهلت نگه‌داری خودکار تمام شود
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  if (isLoading) {
    return (
      <p className="muted" role="status">
        در حال دریافت اطلاعات رزرو…
      </p>
    );
  }

  if (error) {
    const isNotFound = error instanceof ApiError && error.status === 404;
    return (
      <Notice tone="error">
        {isNotFound ? "رزرو مورد نظر پیدا نشد." : errorMessage(error)}{" "}
        <Link href="/bookings">بازگشت به رزروها</Link>
      </Notice>
    );
  }

  if (!booking) return null;

  const startsAt = parseApiDateTime(booking.startTime);
  const endsAt = parseApiDateTime(booking.endTime);
  const holdExpiresAt = parseApiDateTime(booking.holdExpiresAt);
  const isPendingPayment = booking.status === BookingStatus.PendingPayment;
  const canPay = now !== null && isPendingPayment && holdExpiresAt.getTime() > now;
  const canCancel = now !== null && CANCELLABLE_BOOKING_STATUSES.includes(booking.status) && startsAt.getTime() > now;
  const remaining = Math.max(0, booking.totalPrice - booking.paidByBooker);

  async function handlePay() {
    setIsActing(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const result = await apiMutate<PayResult>(`bookings/${bookingId}/pay`, {});
      if (result.redirectUrl) {
        window.location.assign(result.redirectUrl);
        return;
      }
      await mutate();
      setActionNotice("پرداخت ثبت شد.");
    } catch (caught) {
      setActionError(errorMessage(caught));
    }
    setIsActing(false);
  }

  async function handleCancel() {
    if (!window.confirm("لغو این رزرو قطعی است. ادامه می‌دهید؟")) return;
    setIsActing(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const result = await apiMutate<CancelResult>(`bookings/${bookingId}/cancel`);
      await mutate();
      setActionNotice(
        result.refunded > 0
          ? `رزرو لغو شد و ${formatPrice(result.refunded)} به حساب شما بازگشت.`
          : "رزرو لغو شد.",
      );
    } catch (caught) {
      setActionError(errorMessage(caught));
    }
    setIsActing(false);
  }

  return (
    <div className="detail-layout">
      <div className="detail-main">
        {payFailed ? (
          <Notice tone="info">
            اتصال به درگاه پرداخت برقرار نشد؛ رزرو شما در وضعیت «انتظار پرداخت» ثبت شده است. از دکمه‌ی پرداخت دوباره تلاش کنید.
          </Notice>
        ) : null}
        {booking.matchId ? (
          <Link className="btn btn-ghost" href={`/matches/${booking.matchId}`}>
            بازگشت به بازی و مشاهده وضعیت سهم‌ها
          </Link>
        ) : null}
        <section className="panel stack" aria-labelledby="booking-summary-heading">
          <div className="row between">
            <h2 id="booking-summary-heading" className="h3">
              {booking.clubName}
            </h2>
            <BookingStatusBadge status={booking.status} />
          </div>
          <dl className="facts">
            <div>
              <dt>زمین</dt>
              <dd>
                <Link href={`/courts/${booking.courtId}`}>{booking.courtName}</Link>
              </dd>
            </div>
            <div>
              <dt>زمان شروع</dt>
              <dd>{formatDateTime(startsAt)}</dd>
            </div>
            <div>
              <dt>پایان</dt>
              <dd>{formatTime(endsAt)}</dd>
            </div>
            <div>
              <dt>نام رزروکننده</dt>
              <dd>{booking.bookerName}</dd>
            </div>
          </dl>
        </section>

        {booking.extras.length > 0 ? (
          <section className="panel stack" aria-labelledby="extras-heading">
            <h2 id="extras-heading" className="h4">
              خدمات اضافه
            </h2>
            <ul className="stack-sm">
              {booking.extras.map((extra) => (
                <li key={`${extra.name}-${extra.quantity}`} className="row between">
                  <span>
                    {extra.name} × {extra.quantity}
                  </span>
                  <span>{formatPrice(extra.totalPrice)}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>

      <aside className="detail-aside" aria-label="پرداخت و اقدامات">
        <section className="panel stack">
          <h2 className="h4">پرداخت</h2>
          <dl className="facts">
            <div>
              <dt>مبلغ کل</dt>
              <dd>{formatPrice(booking.totalPrice)}</dd>
            </div>
            <div>
              <dt>پرداخت‌شده</dt>
              <dd>{formatPrice(booking.paidByBooker)}</dd>
            </div>
            <div>
              <dt>مانده</dt>
              <dd>{formatPrice(remaining)}</dd>
            </div>
          </dl>

          {canPay ? (
            <p className="small muted">
              رزرو تا ساعت {formatTime(holdExpiresAt)} نگه داشته می‌شود.
            </p>
          ) : null}

          {actionNotice ? <Notice tone="success">{actionNotice}</Notice> : null}
          {actionError ? <Notice tone="error">{actionError}</Notice> : null}

          {canPay ? (
            <button type="button" className="btn btn-primary btn-block" disabled={isActing} onClick={handlePay}>
              {isActing ? "در حال انتقال به درگاه…" : "پرداخت رزرو"}
            </button>
          ) : null}

          {canCancel ? (
            <button type="button" className="btn btn-danger btn-block" disabled={isActing} onClick={handleCancel}>
              لغو رزرو
            </button>
          ) : null}

          {now !== null && !canPay && !canCancel ? (
            <p className="small muted">برای این رزرو اقدام دیگری لازم نیست.</p>
          ) : null}
        </section>
      </aside>
    </div>
  );
}

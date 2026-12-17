"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { DayStrip, type DayItem } from "./day-strip";
import { Notice } from "./notice";
import { SlotGrid } from "./slot-grid";
import { ApiError, errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { formatCount } from "@/lib/format";
import {
  addDaysToKey,
  formatDay,
  formatPrice,
  formatTime,
  parseApiDateTime,
  toDateKey,
} from "@/lib/format";
import type { Booking, DaySummary, PayResult, Slot } from "@/lib/types";

const DAYS_AHEAD = 7;

type BookingWidgetProps = {
  courtId: number;
  isSignedIn: boolean;
  minimumBookingPayment: number;
  initialDate?: string;
  initialStartTime?: string;
};

export function BookingWidget({
  courtId,
  isSignedIn,
  minimumBookingPayment,
  initialDate,
  initialStartTime,
}: BookingWidgetProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [todayKey] = useState(() => toDateKey(new Date()));
  const [selectedDate, setSelectedDate] = useState(() => initialDate ?? todayKey);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [isBooking, setIsBooking] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const pendingStartRef = useRef<string | null>(initialStartTime ?? null);

  const { data: summary } = useSWR<DaySummary[]>(
    proxyPath(`courts/${courtId}/availability/summary?from=${todayKey}&days=${DAYS_AHEAD}`),
    apiFetcher,
  );

  const {
    data: slots,
    error: slotsError,
    isLoading: isSlotsLoading,
    mutate: refreshSlots,
  } = useSWR<Slot[]>(proxyPath(`courts/${courtId}/availability?date=${selectedDate}`), apiFetcher);

  const days: DayItem[] = Array.from({ length: DAYS_AHEAD }, (_, offset) => {
    const dateKey = addDaysToKey(todayKey, offset);
    const match = summary?.find((item) => item.date.slice(0, 10) === dateKey);
    return { dateKey, freeSlots: match ? match.freeSlots : null };
  });

  useEffect(() => {
    setSelectedDate(initialDate ?? todayKey);
    setSelectedSlot(null);
    setBookingError(null);
    pendingStartRef.current = initialStartTime ?? null;
  }, [initialDate, initialStartTime, todayKey]);

  useEffect(() => {
    const wanted = pendingStartRef.current;
    if (!slots || !wanted) return;
    pendingStartRef.current = null;
    const match = slots.find((slot) => slot.startTime === wanted && slot.available);
    if (match) setSelectedSlot(match);
  }, [slots]);

  function handleSelectDate(dateKey: string) {
    pendingStartRef.current = null;
    setSelectedDate(dateKey);
    setSelectedSlot(null);
    setBookingError(null);
  }

  async function handleBook() {
    if (!selectedSlot) return;

    if (!isSignedIn) {
      const nextPath = `${pathname}${window.location.search}`;
      router.push(`/login?next=${encodeURIComponent(nextPath)}`);
      return;
    }

    setIsBooking(true);
    setBookingError(null);

    let booking: Booking;
    try {
      booking = await apiMutate<Booking>("bookings", {
        courtId,
        startTime: selectedSlot.startTime,
      });
    } catch (error) {
      setIsBooking(false);
      setSelectedSlot(null);
      void refreshSlots();
      setBookingError(error instanceof ApiError ? error.message : errorMessage(error));
      return;
    }

    try {
      const payment = await apiMutate<PayResult>(`bookings/${booking.id}/pay`, {});
      if (payment.redirectUrl) {
        window.location.assign(payment.redirectUrl);
        return;
      }
    } catch {
      // رزرو ساخته شده است؛ به صفحه‌ی رزرو می‌رویم و آنجا اخطار «پرداخت ناموفق» نمایش می‌دهیم
      router.push(`/bookings/${booking.id}?pay=failed`);
      return;
    }

    router.push(`/bookings/${booking.id}`);
  }

  const selectedEnd = selectedSlot ? parseApiDateTime(selectedSlot.endTime) : null;
  const selectedStart = selectedSlot ? parseApiDateTime(selectedSlot.startTime) : null;

  return (
    <section className="booking-widget" aria-labelledby="booking-heading">
      <h2 id="booking-heading" className="h3">
        رزرو زمین
      </h2>

      <DayStrip days={days} selectedDate={selectedDate} onSelect={handleSelectDate} />

      <SlotGrid
        slots={slots}
        isLoading={isSlotsLoading}
        hasError={Boolean(slotsError)}
        selectedStartTime={selectedSlot?.startTime ?? null}
        onSelect={setSelectedSlot}
      />

      {slots && slots.filter((slot) => slot.available).length > 0 && slots.filter((slot) => slot.available).length <= 3 ? (
        <p className="slot-urgency" role="status">
          فقط {formatCount(slots.filter((slot) => slot.available).length)} ساعت خالی در این روز مانده است
        </p>
      ) : null}

      <div className="booking-summary" aria-live="polite">
        {selectedSlot && selectedStart && selectedEnd ? (
          <>
            <p>
              <strong>{formatDay(selectedStart)}</strong>
            </p>
            <p>
              ساعت {formatTime(selectedStart)} تا {formatTime(selectedEnd)} ·{" "}
              <strong>{formatPrice(selectedSlot.price)}</strong>
            </p>
          </>
        ) : (
          <p className="muted">یک ساعت خالی را انتخاب کنید.</p>
        )}
        {minimumBookingPayment > 0 ? (
          <p className="muted small">حداقل پیش‌پرداخت: {formatPrice(minimumBookingPayment)}</p>
        ) : null}
      </div>

      {bookingError ? <Notice tone="error">{bookingError}</Notice> : null}

      <button
        type="button"
        className="btn btn-primary btn-lg btn-block"
        disabled={!selectedSlot || isBooking}
        onClick={handleBook}
      >
        {isBooking ? "در حال ثبت رزرو…" : isSignedIn ? "پرداخت و رزرو" : "ورود و ادامه رزرو"}
      </button>

      <p className="booking-reassurance small muted">
        پرداخت امن · تأیید فوری · لغو طبق سیاست باشگاه
      </p>
    </section>
  );
}

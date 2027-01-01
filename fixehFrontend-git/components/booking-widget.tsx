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
import type { MatchSocialDetail } from "@/lib/match-social";
import { COST_SPLIT_LABELS } from "@/lib/match-social";

const DAYS_AHEAD = 7;

type BookingWidgetProps = {
  courtId: number;
  isSignedIn: boolean;
  minimumBookingPayment: number;
  initialDate?: string;
  initialStartTime?: string;
  initialMatchId?: string;
};

export function BookingWidget({
  courtId,
  isSignedIn,
  minimumBookingPayment,
  initialDate,
  initialStartTime,
  initialMatchId,
}: BookingWidgetProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [todayKey] = useState(() => toDateKey(new Date()));
  const [selectedDate, setSelectedDate] = useState(() => initialDate ?? todayKey);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [isBooking, setIsBooking] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [method, setMethod] = useState(2);
  const [matchId, setMatchId] = useState("");
  const [matchIdReady, setMatchIdReady] = useState(false);
  const [chosen, setChosen] = useState<number[]>([]);
  const { data: extras } = useSWR<{ id: number; name: string; price: number }[]>(proxyPath(`courts/${courtId}/extras`), apiFetcher);
  const { data: matchContext, error: matchContextError, isLoading: isMatchContextLoading } = useSWR<MatchSocialDetail>(
    matchId ? proxyPath(`matches/${matchId}`) : null,
    apiFetcher,
    { shouldRetryOnError: false },
  );
  // شماره‌ی بازی از صفحه‌ی بازی همراه کاربر می‌آید
  useEffect(() => {
    const storedMatchId = window.sessionStorage.getItem("fixeh:matchId") ?? "";
    const nextMatchId = initialMatchId ?? storedMatchId;
    setMatchId(/^\d+$/.test(nextMatchId) ? nextMatchId : "");
    // مقدار قدیمی فقط fallback است؛ بعد از خواندن پاک می‌شود تا به رزرو بعدی نشت نکند.
    window.sessionStorage.removeItem("fixeh:matchId");
    setMatchIdReady(true);
  }, [initialMatchId]);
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
    const wantedTimestamp = parseApiDateTime(wanted).getTime();
    const match = slots.find((slot) =>
      slot.available && Math.abs(parseApiDateTime(slot.startTime).getTime() - wantedTimestamp) < 60_000,
    );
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
        matchId: matchId ? Number(matchId) : null,
        paymentMode: matchId && matchContext && matchContext.costSplitType !== 3 ? 2 : 1,
        extras: chosen.map((extraId) => ({ extraId, quantity: 1 })),
      });
    } catch (error) {
      setIsBooking(false);
      setSelectedSlot(null);
      void refreshSlots();
      setBookingError(error instanceof ApiError ? error.message : errorMessage(error));
      return;
    }

    try {
      if (matchId) window.sessionStorage.setItem("fixeh:pendingMatchReturn", matchId);
      const payment = await apiMutate<PayResult>(`bookings/${booking.id}/pay`, { method });
      window.sessionStorage.removeItem("fixeh:matchId");
      if (payment.redirectUrl) {
        window.location.assign(payment.redirectUrl);
        return;
      }
    } catch {
      // رزرو ساخته شده است؛ برای پرداخت ناموفق جزئیات همان رزرو نمایش داده می‌شود.
      window.sessionStorage.removeItem("fixeh:pendingMatchReturn");
      router.push(`/bookings/${booking.id}?pay=failed`);
      return;
    }

    window.sessionStorage.removeItem("fixeh:matchId");
    router.push(matchId ? `/matches/${matchId}` : `/bookings/${booking.id}`);
  }

  const selectedEnd = selectedSlot ? parseApiDateTime(selectedSlot.endTime) : null;
  const selectedStart = selectedSlot ? parseApiDateTime(selectedSlot.startTime) : null;

  return (
    <section className="booking-widget" aria-labelledby="booking-heading">
      <h2 id="booking-heading" className="h3">
        رزرو زمین
      </h2>

      {matchId ? (
        <div className="booking-match-context">
          {matchContext ? (
            <>
              <span className="booking-match-kicker">رزرو برای بازی</span>
              <strong>{matchContext.title}</strong>
              <p>
                روش هزینه: {COST_SPLIT_LABELS[matchContext.costSplitType] ?? "مشخص‌شده در بازی"}
                {matchContext.costSplitType === 3
                  ? " · هزینه کامل بازی با سازنده است"
                  : matchContext.costSplitType === 2
                    ? " · حداقل پیش‌پرداخت با سازنده است؛ سهم‌ها بعد از حضور بازیکنان تعیین می‌شود"
                    : " · سهم سازنده برای ثبت رزرو پرداخت می‌شود"}
              </p>
              <span className="booking-match-steps">۱. انتخاب سانس&nbsp; ← &nbsp;۲. پرداخت&nbsp; ← &nbsp;۳. بازگشت به بازی و پیگیری سهم‌ها</span>
            </>
          ) : isMatchContextLoading ? (
            <p>در حال دریافت اطلاعات بازی…</p>
          ) : (
            <p role="alert">اطلاعات بازی دریافت نشد. به صفحه بازی برگرد و دوباره انتخاب زمین را بزن.</p>
          )}
        </div>
      ) : null}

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

      <div className="booking-checkout">
        <div className="booking-summary" aria-live="polite">
          {selectedSlot && selectedStart && selectedEnd ? (
            <>
              <p><strong>{formatDay(selectedStart)}</strong></p>
              <p>ساعت {formatTime(selectedStart)} تا {formatTime(selectedEnd)} · <strong>{formatPrice(selectedSlot.price)}</strong></p>
            </>
          ) : (
            <p className="muted">یک ساعت خالی را انتخاب کنید.</p>
          )}
          {matchId && matchContext ? (
            <p className="muted small">
              {matchContext.costSplitType === 1
                ? "برای ثبت رزرو، سهم سازنده طبق تقسیم مساوی پرداخت می‌شود."
                : matchContext.costSplitType === 2
                  ? minimumBookingPayment > 0
                    ? <>برای ثبت رزرو حداقل <strong>{formatPrice(minimumBookingPayment)}</strong> پرداخت می‌کنی؛ سهم نهایی بازیکنان بعد از تأیید حضورشان مشخص می‌شود.</>
                    : "برای ثبت رزرو باید کل هزینه را پرداخت کنی؛ چون حداقل پیش‌پرداختی برای این زمین تعریف نشده است."
                  : "چون پرداخت کامل با سازنده است، کل هزینه رزرو باید پرداخت شود."}
            </p>
          ) : !matchId ? (
            <p className="muted small">برای تأیید رزرو عادی، کل مبلغ سانس باید پرداخت شود.</p>
          ) : null}
        </div>

        {isSignedIn ? (
          <div className="booking-payment-options stack-sm">
            {extras?.length ? (
              <div className="booking-extras-list">
                <strong>خدمات اضافه</strong>
                {extras.map((e) => (
                  <label key={e.id} className="row">
                    <input type="checkbox" checked={chosen.includes(e.id)} onChange={(ev) => setChosen(ev.target.checked ? [...chosen, e.id] : chosen.filter((x) => x !== e.id))} />
                    {e.name} — {formatPrice(e.price)}
                  </label>
                ))}
              </div>
            ) : null}
            <label className="field">روش پرداخت
              <select value={method} onChange={(ev) => setMethod(Number(ev.target.value))}>
                <option value={2}>درگاه بانکی</option><option value={1}>کیف پول</option><option value={3}>کیف پول و مابقی از درگاه</option>
              </select>
            </label>
          </div>
        ) : null}

        {matchContextError && matchId ? <Notice tone="error">اطلاعات بازی دریافت نشد. دوباره از صفحه بازی وارد انتخاب زمین شوید.</Notice> : null}
        {bookingError ? <Notice tone="error">{bookingError}</Notice> : null}

        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          disabled={!matchIdReady || !selectedSlot || isBooking || Boolean(matchId && (isMatchContextLoading || !matchContext))}
          onClick={handleBook}
        >
          {isBooking ? "در حال ثبت رزرو…" : isSignedIn ? "تأیید و پرداخت رزرو" : "ورود و ادامه رزرو"}
        </button>
        <p className="booking-reassurance small muted">پرداخت امن · تأیید رزرو پس از پرداخت موردنیاز · لغو طبق سیاست باشگاه</p>
      </div>
    </section>
  );
}

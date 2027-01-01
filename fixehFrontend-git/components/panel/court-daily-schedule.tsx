"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";
import { Notice } from "@/components/notice";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { errorMessage } from "@/lib/errors";
import { formatPrice, formatTime, parseApiDateTime, toDateKey } from "@/lib/format";
import { BookingStatus, CANCELLABLE_BOOKING_STATUSES } from "@/lib/labels";
import { useOwnerDashboard } from "@/lib/owner-hooks";
import type { Booking } from "@/lib/types";

type CourtOption = { courtId: number; courtName: string };
const TERMINAL_BOOKING_STATUSES = new Set<number>([BookingStatus.CancelledByUser, BookingStatus.CancelledByClub, BookingStatus.CancelledByAdmin, BookingStatus.Expired]);

type OwnerSlot = {
  startTime: string;
  endTime: string;
  price: number;
  status: "available" | "booked" | "blocked" | "unavailable";
  blockReason: string | null;
  note: string | null;
  blockId: number | null;
};

const REASONS = [
  { value: 3, label: "شاگرد خصوصی / مربی‌گری" },
  { value: 1, label: "تعمیرات و نگهداری" },
  { value: 2, label: "استفاده شخصی / رویداد خصوصی" },
  { value: 5, label: "سایر موارد" },
];

const STATUS: Record<OwnerSlot["status"], { label: string; className: string }> = {
  available: { label: "آزاد", className: "is-available" },
  booked: { label: "رزرو بازیکن", className: "is-booked" },
  blocked: { label: "مسدود توسط باشگاه", className: "is-blocked" },
  unavailable: { label: "خارج از زمان رزرو", className: "is-unavailable" },
};

export function CourtDailySchedule({ courts }: { courts: CourtOption[] }) {
  const [courtId, setCourtId] = useState<number | null>(courts[0]?.courtId ?? null);
  const [date, setDate] = useState(() => toDateKey(new Date()));
  const [reason, setReason] = useState(3);
  const [note, setNote] = useState("");
  const [selected, setSelected] = useState<OwnerSlot | null>(null);
  const [busy, setBusy] = useState(false);
  const [pendingBookingId, setPendingBookingId] = useState<number | null>(null);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const key = courtId ? proxyPath(`rental-owner/schedule/slots?courtId=${courtId}&date=${date}`) : null;
  const { data: slots, error, isLoading, mutate } = useSWR<OwnerSlot[]>(key, apiFetcher, { shouldRetryOnError: false });
  const { data: dashboard } = useOwnerDashboard();
  const bookingsQuery = new URLSearchParams({ from: date, to: date });
  const bookingsKey = dashboard?.clubId ? proxyPath(`bookings/club/${dashboard.clubId}?${bookingsQuery.toString()}`) : null;
  const { data: bookings, error: bookingsError, mutate: mutateBookings } = useSWR<Booking[]>(bookingsKey, apiFetcher, { shouldRetryOnError: false });
  const selectedCourt = useMemo(() => courts.find((court) => court.courtId === courtId), [courts, courtId]);

  async function blockSlot() {
    if (!courtId || !selected || selected.status !== "available") return;
    setBusy(true);
    setMessage(null);
    try {
      await apiMutate("rental-owner/schedule/blocks", {
        courtId,
        startTime: selected.startTime,
        endTime: selected.endTime,
        reason,
        note: note.trim() || null,
      });
      setSelected(null);
      setNote("");
      await mutate();
      setMessage({ tone: "success", text: "سانس برای این زمین مسدود شد و دیگر برای بازیکنان قابل رزرو نیست." });
    } catch (err) {
      setMessage({ tone: "error", text: errorMessage(err) });
      await mutate();
    } finally {
      setBusy(false);
    }
  }

  async function unblockSlot(slot: OwnerSlot) {
    if (!slot.blockId) return;
    setBusy(true);
    setMessage(null);
    try {
      await apiMutate(`rental-owner/schedule/blocks/${slot.blockId}`, undefined, "DELETE");
      await mutate();
      setMessage({ tone: "success", text: "مسدودسازی برداشته شد." });
    } catch (err) {
      setMessage({ tone: "error", text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  function bookingForSlot(slot: OwnerSlot): Booking | undefined {
    if (!bookings || !courtId) return undefined;
    const slotTimestamp = parseApiDateTime(slot.startTime).getTime();
    return bookings.find((booking) =>
      booking.courtId === courtId &&
      Math.abs(parseApiDateTime(booking.startTime).getTime() - slotTimestamp) < 60_000 &&
      !TERMINAL_BOOKING_STATUSES.has(booking.status),
    );
  }

  async function cancelReservedBooking(booking: Booking) {
    if (!CANCELLABLE_BOOKING_STATUSES.includes(booking.status)) return;
    const confirmed = window.confirm(
      `رزرو ${booking.bookerName} برای ${booking.courtName} لغو شود؟ بازپرداخت کامل به رزروکننده انجام می‌شود، سانس آزاد می‌شود و برای باشگاه امتیاز منفی ثبت می‌شود.`,
    );
    if (!confirmed) return;
    setPendingBookingId(booking.id);
    setMessage(null);
    try {
      await apiMutate(`bookings/${booking.id}/club-cancel`);
      await Promise.all([mutate(), mutateBookings()]);
      setMessage({ tone: "success", text: `رزرو ${booking.bookerName} لغو شد؛ وضعیت سانس و بازپرداخت به‌روزرسانی شد.` });
    } catch (err) {
      setMessage({ tone: "error", text: errorMessage(err) });
      await Promise.all([mutate(), mutateBookings()]);
    } finally {
      setPendingBookingId(null);
    }
  }

  if (courts.length === 0) return <Notice tone="info">ابتدا حداقل یک زمین فعال ایجاد کنید تا تقویم سانس‌های آن نمایش داده شود.</Notice>;

  return (
    <section className="panel schedule-section court-daily-schedule">
      <div className="schedule-section-heading">
        <div>
          <span className="schedule-eyebrow">تقویم عملیاتی زمین</span>
          <h2 className="h3">مشاهده و مدیریت سانس‌ها</h2>
          <p className="muted">سانس‌های آزاد، رزروشده و مسدود را ببینید. برای شاگرد خصوصی، یک سانس آزاد را مسدود کنید.</p>
        </div>
      </div>

      <div className="court-calendar-filters">
        <label className="field">
          <span>زمین</span>
          <select value={courtId ?? ""} onChange={(event) => { setCourtId(Number(event.target.value)); setSelected(null); }}>
            {courts.map((court) => <option key={court.courtId} value={court.courtId}>{court.courtName}</option>)}
          </select>
        </label>
        <label className="field">
          <span>تاریخ شمسی</span>
          <JalaliDatePicker id="owner-court-date" value={date} onChange={(value) => { setDate(value); setSelected(null); }} />
        </label>
      </div>

      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
      {isLoading ? <p className="muted" role="status">در حال دریافت سانس‌های زمین…</p> : null}
      {error ? <Notice tone="error">{errorMessage(error)}</Notice> : null}
      {bookingsError ? <Notice tone="info">جزئیات رزروها دریافت نشد؛ برای لغو رزرو از صفحه <Link href="/panel/bookings">مدیریت رزروها</Link> استفاده کن.</Notice> : null}

      {slots ? (
        slots.length === 0 ? <div className="empty-state">برای این تاریخ سانسی طبق برنامه کاری تعریف نشده است.</div> : (
          <div className="court-slot-grid">
            {slots.map((slot) => {
              const status = STATUS[slot.status] ?? STATUS.unavailable;
              const start = parseApiDateTime(slot.startTime);
              const end = parseApiDateTime(slot.endTime);
              const isSelected = selected?.startTime === slot.startTime;
              return (
                <article className={`court-slot-card ${status.className} ${isSelected ? "is-selected" : ""}`} key={slot.startTime}>
                  <div className="court-slot-card-time">
                    <strong>{formatTime(start)} تا {formatTime(end)}</strong>
                    <span>{formatPrice(slot.price)}</span>
                  </div>
                  <span className="court-slot-status">{status.label}</span>
                  {slot.status === "blocked" && slot.note ? <small>{slot.note}</small> : null}
                  {slot.status === "booked" ? (() => {
                    const booking = bookingForSlot(slot);
                    return booking ? (
                      <div className="court-slot-booking-actions">
                        <small>رزروکننده: {booking.bookerName}</small>
                        <small>پرداخت‌شده: {formatPrice(booking.paidByBooker)} از {formatPrice(booking.totalPrice)}</small>
                        {booking.matchId ? <small>متصل به <Link href={`/matches/${booking.matchId}`}>بازی #{booking.matchId}</Link></small> : null}
                        {CANCELLABLE_BOOKING_STATUSES.includes(booking.status) ? (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => void cancelReservedBooking(booking)}
                            disabled={pendingBookingId === booking.id || busy}
                          >
                            {pendingBookingId === booking.id ? "در حال لغو…" : "لغو و بازپرداخت"}
                          </button>
                        ) : <small>این رزرو در وضعیت قابل لغو توسط باشگاه نیست.</small>}
                      </div>
                    ) : bookings
                      ? <small>اطلاعات این رزرو پیدا نشد؛ از بخش <Link href="/panel/bookings">رزروها</Link> مدیریت کن.</small>
                      : <small>در حال دریافت اطلاعات رزرو…</small>;
                  })() : null}
                  {slot.status === "available" ? (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setSelected(slot); setMessage(null); }} disabled={busy || pendingBookingId !== null}>
                      مسدودکردن سانس
                    </button>
                  ) : null}
                  {slot.status === "blocked" && slot.blockId ? (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => void unblockSlot(slot)} disabled={busy || pendingBookingId !== null}>
                      برداشتن مسدودی
                    </button>
                  ) : null}
                </article>
              );
            })}
          </div>
        )
      ) : null}

      {selected ? (
        <div className="court-block-editor" aria-label="ثبت مسدودسازی سانس">
          <div>
            <span className="schedule-eyebrow">ثبت مسدودسازی</span>
            <h3 className="h3">{selectedCourt?.courtName} · {formatTime(parseApiDateTime(selected.startTime))} تا {formatTime(parseApiDateTime(selected.endTime))}</h3>
          </div>
          <label className="field">
            <span>دلیل</span>
            <select value={reason} onChange={(event) => setReason(Number(event.target.value))}>
              {REASONS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <label className="field">
            <span>توضیحات (اختیاری)</span>
            <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={300} placeholder="مثلاً جلسه تمرین خصوصی با شاگرد" />
          </label>
          <div className="row">
            <button type="button" className="btn btn-primary" onClick={() => void blockSlot()} disabled={busy}>{busy ? "در حال ثبت…" : "تأیید و مسدودکردن"}</button>
            <button type="button" className="btn btn-ghost" onClick={() => setSelected(null)} disabled={busy}>انصراف</button>
          </div>
        </div>
      ) : null}

      <p className="muted small">برای سانس رزروشده، نام رزروکننده و مبلغ پرداختی نمایش داده می‌شود. لغو از همین تقویم، بازپرداخت را از مسیر API موجود انجام می‌دهد و پس از موفقیت سانس دوباره دریافت می‌شود. اگر بازه‌ای نمایش داده نمی‌شود، ساعات کاری همان روز را بررسی کنید.</p>
    </section>
  );
}

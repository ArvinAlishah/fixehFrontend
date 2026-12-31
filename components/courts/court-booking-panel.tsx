"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import { formatPrice } from "@/lib/format";
import { proxyPath } from "@/lib/fetcher";
import { apiFetcher } from "@/lib/fetcher";
import {
  addDaysToDateKey,
  dateKeyToJalali,
  dateKeyWeekday,
  formatJalaliDate,
  JALALI_MONTHS,
  JALALI_WEEKDAYS_SHORT,
  tehranDateKey,
  toPersianDigits,
} from "@/lib/jalali";
import {
  normalizeSlotMatrix,
  type CourtDetail,
  type SlotMatrix,
  type SlotMatrixSlot,
} from "@/lib/court-api";
import { addCartItem } from "@/lib/cart";
import { Notice } from "@/components/notice";
import "./courts.css";

const DAYS_AHEAD = 14;

function clock24(value: string): string {
  const direct = /^(\d{1,2}):(\d{2})/.exec(value);
  if (direct && !value.includes("T")) {
    return `${direct[1].padStart(2, "0")}:${direct[2]}`;
  }
  const parsed = new Date(value);
  if (!Number.isNaN(parsed.getTime())) {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Tehran",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(parsed);
    return `${parts.find((part) => part.type === "hour")?.value ?? "00"}:${parts.find((part) => part.type === "minute")?.value ?? "00"}`;
  }
  return direct ? `${direct[1].padStart(2, "0")}:${direct[2]}` : value;
}

function displayClock(value: string): string {
  return toPersianDigits(clock24(value));
}

function dayLabel(dateKey: string): { weekday: string; day: string; month: string } {
  const jalali = dateKeyToJalali(dateKey);
  const weekdayIndex = dateKeyWeekday(dateKey);
  return {
    weekday: JALALI_WEEKDAYS_SHORT[((weekdayIndex % 7) + 7) % 7] ?? "",
    day: jalali ? toPersianDigits(jalali.jd) : "",
    month: jalali ? JALALI_MONTHS[jalali.jm - 1] ?? "" : "",
  };
}

async function fetchMatrix(url: string): Promise<SlotMatrix | null> {
  const raw = await apiFetcher(url);
  return normalizeSlotMatrix(raw);
}

type CourtBookingPanelProps = {
  court: CourtDetail;
  initialDate?: string;
  initialTime?: string;
};

export function CourtBookingPanel({ court, initialDate, initialTime }: CourtBookingPanelProps) {
  const todayKey = useMemo(() => tehranDateKey(new Date()), []);
  const days = useMemo(
    () => Array.from({ length: DAYS_AHEAD }, (_, offset) => addDaysToDateKey(todayKey, offset)),
    [todayKey],
  );
  const [date, setDate] = useState(() => (initialDate && days.includes(initialDate) ? initialDate : todayKey));
  const [selected, setSelected] = useState<SlotMatrixSlot | null>(null);
  const [added, setAdded] = useState(false);
  const [initialApplied, setInitialApplied] = useState(!initialTime);

  const matrixKey = proxyPath(`courts/${court.id}/slot-matrix?date=${date}`);
  const { data: matrix, error, isLoading, mutate } = useSWR<SlotMatrix | null>(matrixKey, fetchMatrix, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });

  useEffect(() => {
    if (initialApplied || !matrix || !initialTime) return;
    const targetHour = initialTime.slice(0, 2);
    for (const group of matrix.groups) {
      const match = group.slots.find((slot) => slot.status === "free" && clock24(slot.startTime).startsWith(targetHour));
      if (match) {
        setSelected(match);
        break;
      }
    }
    setInitialApplied(true);
  }, [matrix, initialTime, initialApplied]);

  const [aside, setAside] = useState<Element | null>(null);
  useEffect(() => setAside(document.getElementById("fxc-aside")), []);

  function changeDate(nextDate: string) {
    setDate(nextDate);
    setSelected(null);
    setAdded(false);
  }

  function selectSlot(slot: SlotMatrixSlot) {
    setSelected(slot);
    setAdded(false);
  }

  function handleAddToCart() {
    if (!selected) return;
    const start = clock24(selected.startTime);
    const end = clock24(selected.endTime);
    const price = selected.price ?? court.hourlyRate;
    addCartItem({
      kind: "court",
      title: court.name,
      courtId: court.id,
      courtName: court.name,
      clubId: court.clubId > 0 ? court.clubId : null,
      clubName: court.clubName || "باشگاه",
      date,
      startTime: start,
      endTime: end,
      timeLabel: `${toPersianDigits(start)} تا ${toPersianDigits(end)}`,
      unitPrice: price,
      imageUrl: court.imageUrl,
      cityName: court.cityName,
      quantity: 1,
    });
    setAdded(true);
  }

  const groups = matrix?.groups ?? [];
  const selectedPrice = selected ? selected.price ?? court.hourlyRate : court.hourlyRate;

  const allBooked = groups.length > 0 && groups.every((group) => group.slots.every((slot) => slot.status !== "free"));
  const tomorrow = days[days.indexOf(date) + 1];
  const timeRange = selected ? `${displayClock(selected.startTime)} تا ${displayClock(selected.endTime)}` : "";

  const bar = (
    <div className="fxc-bar">
      <div className="fxc-bar-info" aria-live="polite">
        <strong>{formatPrice(selectedPrice)}</strong>
        <span>{selected ? `${formatJalaliDate(date)} · ${timeRange}` : "هزینه هر ساعت"}</span>
      </div>
      {added ? (
        <Link href="/orders" className="fxc-bar-btn">تکمیل رزرو</Link>
      ) : (
        <button
          type="button"
          className="fxc-bar-btn"
          onClick={() =>
            selected ? handleAddToCart() : document.getElementById("fxc-booking")?.scrollIntoView({ block: "start" })
          }
        >
          {selected ? "افزودن به سبد" : "انتخاب ساعت"}
        </button>
      )}
      {added ? <p className="fxc-bar-note" role="status">{timeRange} به سبد اضافه شد.</p> : null}
    </div>
  );

  return (
    <section id="fxc-booking" className="fxc-section fxc-booking" aria-label="رزرو زمین">
      <h2 className="fxc-section-title">روز و ساعت را انتخاب کنید</h2>

      <fieldset className="fxc-pick-days">
        <legend className="fxc-sr">روز</legend>
        {days.map((dayKey, index) => {
          const label = dayLabel(dayKey);
          return (
            <label key={dayKey} className="fxc-pick">
              <input type="radio" name="fxc-day" checked={dayKey === date} onChange={() => changeDate(dayKey)} />
              <small>{index === 0 ? "امروز" : index === 1 ? "فردا" : label.weekday}</small>
              <strong>{label.day} {label.month}</strong>
            </label>
          );
        })}
      </fieldset>

      {error ? (
        <div className="fxc-state">
          <Notice tone="error">ساعت‌ها دریافت نشد. اتصال اینترنت را بررسی و دوباره تلاش کنید.</Notice>
          <button type="button" className="fxc-ghost" onClick={() => void mutate()}>تلاش دوباره</button>
        </div>
      ) : isLoading ? (
        <p className="fxc-loading" role="status">در حال دریافت ساعت‌ها…</p>
      ) : groups.length === 0 ? (
        <Notice>برای این روز ساعتی تعریف نشده است.</Notice>
      ) : (
        <>
          {allBooked ? (
            <div className="fxc-state">
              <p role="status">همه ساعت‌های این روز پر است.</p>
              {tomorrow ? (
                <button type="button" className="fxc-ghost" onClick={() => changeDate(tomorrow)}>نمایش روز بعد</button>
              ) : null}
            </div>
          ) : null}
          {groups.map((group) => (
            <fieldset key={`${group.id}`} className="fxc-pick-slots">
              <legend>{group.title}</legend>
              {group.slots.map((slot) => {
                const isFree = slot.status === "free";
                const isSelected = selected?.startTime === slot.startTime && selected?.endTime === slot.endTime;
                return (
                  <label key={`${slot.startTime}-${slot.endTime}`} className={`fxc-pick${isFree ? "" : " is-booked"}`}>
                    <input type="radio" name="fxc-slot" disabled={!isFree} checked={isSelected} onChange={() => selectSlot(slot)} />
                    <strong>{displayClock(slot.startTime)} تا {displayClock(slot.endTime)}</strong>
                    <small>{!isFree ? "رزرو شده" : isSelected ? "انتخاب شما" : formatPrice(slot.price ?? court.hourlyRate)}</small>
                  </label>
                );
              })}
            </fieldset>
          ))}
        </>
      )}
      <p className="fxc-booking-sub">ساعت‌ها به وقت تهران و یک‌ساعته هستند. برای رزرو نیازی به ورود ندارید.</p>

      {aside ? createPortal(bar, aside) : null}
    </section>
  );
}

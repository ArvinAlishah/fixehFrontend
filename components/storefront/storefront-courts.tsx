"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import {
  addDaysToKey,
  formatCount,
  formatDayTile,
  formatPrice,
  formatRating,
  formatTime,
  formatTimeRange,
  parseApiDateTime,
  resolveMediaUrl,
  toDateKey,
} from "@/lib/format";
import type { Slot } from "@/lib/types";
import { formatMatchDate, type MatchDetail } from "@/lib/matches";
import type { StorefrontCourt } from "@/lib/storefront";
import { SmartImage } from "./storefront-image";
import { StorefrontEmpty } from "./storefront-empty";
import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  PhoneIcon,
  StarIcon,
} from "./storefront-icons";

type CourtSlots = { courtId: number; slots: Slot[] };
type TimeChoice = { key: number; startTime: string; endTime: string; timeLabel: string; courtCount: number; minPrice: number };
type StorefrontCourtsProps = {
  courts: StorefrontCourt[];
  matchId?: string;
  initialDate?: string;
  initialTime?: string;
  initialSportId?: number;
  phoneNumber?: string | null;
};

function normalizeTimeLabel(label: string): string {
  return label.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
}

export function StorefrontCourts({ courts, matchId, initialDate, initialTime, initialSportId, phoneNumber }: StorefrontCourtsProps) {
  const router = useRouter();
  const todayKey = useMemo(() => toDateKey(new Date()), []);
  const initialDateKey = initialDate && initialDate >= todayKey ? initialDate : null;
  const [baseDate, setBaseDate] = useState(todayKey);
  const [weekOffset, setWeekOffset] = useState(() => {
    if (!initialDateKey) return 0;
    const diffDays = Math.floor((Date.parse(`${initialDateKey}T00:00:00Z`) - Date.parse(`${todayKey}T00:00:00Z`)) / 86_400_000);
    return diffDays > 6 ? Math.floor(diffDays / 7) : 0;
  });
  const [selectedDate, setSelectedDate] = useState(initialDateKey ?? todayKey);
  const [selectedTime, setSelectedTime] = useState<number | null>(null);
  const [allCourtsOpen, setAllCourtsOpen] = useState(false);
  const initializedMatchDate = useRef(false);
  const autoSelectedMatchTime = useRef(false);
  const autoSelectedInitialTime = useRef(false);
  const detailsRef = useRef<HTMLDivElement>(null);
  const { data: matchDetails } = useSWR<MatchDetail>(
    matchId ? proxyPath(`matches/${matchId}`) : null,
    apiFetcher,
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );
  const matchDateKey = matchDetails?.preferredStartAt ? toDateKey(parseApiDateTime(matchDetails.preferredStartAt)) : null;
  const matchStartTimestamp = matchDetails?.preferredStartAt ? parseApiDateTime(matchDetails.preferredStartAt).getTime() : null;
  const isMatchLocked = Boolean(matchId && matchDetails?.preferredStartAt);

  const scopedCourts = useMemo(() => {
    if (!initialSportId) return courts;
    const matched = courts.filter((court) => court.sportId === initialSportId);
    return matched.length > 0 ? matched : courts;
  }, [courts, initialSportId]);
  const activeSportName = initialSportId && scopedCourts !== courts
    ? scopedCourts.find((court) => court.sportId === initialSportId)?.sportName ?? null
    : null;
  const hasMultipleCourts = scopedCourts.length > 1;

  useEffect(() => {
    if (!matchId || !matchDateKey || initializedMatchDate.current) return;
    initializedMatchDate.current = true;
    setBaseDate(matchDateKey);
    setSelectedDate(matchDateKey);
    setWeekOffset(0);
  }, [matchId, matchDateKey]);

  const courtIds = scopedCourts.map((court) => court.id).join(",");
  const availabilityKey = scopedCourts.length ? `club-availability:${selectedDate}:${courtIds}` : null;

  const { data: courtSlots, error, isLoading, mutate } = useSWR<CourtSlots[]>(
    availabilityKey,
    async () => Promise.all(scopedCourts.map(async (court) => ({
      courtId: court.id,
      slots: await apiFetcher<Slot[]>(proxyPath(`courts/${court.id}/availability?date=${selectedDate}`)),
    }))),
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );

  const weekStart = addDaysToKey(baseDate, weekOffset * 7);
  const previousWeekStart = addDaysToKey(baseDate, (weekOffset - 1) * 7);
  const canGoPrevious = addDaysToKey(previousWeekStart, 6) >= todayKey;
  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const dateKey = addDaysToKey(weekStart, index);
    return { dateKey, ...formatDayTile(dateKey) };
  }), [weekStart]);

  const times = useMemo<TimeChoice[]>(() => {
    if (!courtSlots) return [];
    const byTimestamp = new Map<number, TimeChoice>();
    for (const court of scopedCourts) {
      const availableSlots = courtSlots.find((entry) => entry.courtId === court.id)?.slots ?? [];
      for (const slot of availableSlots) {
        if (!slot.available) continue;
        const timestamp = parseApiDateTime(slot.startTime).getTime();
        if (!Number.isFinite(timestamp)) continue;
        const current = byTimestamp.get(timestamp);
        if (current) {
          current.courtCount += 1;
          current.minPrice = Math.min(current.minPrice, slot.price);
        } else {
          byTimestamp.set(timestamp, {
            key: timestamp,
            startTime: slot.startTime,
            endTime: slot.endTime,
            timeLabel: formatTime(parseApiDateTime(slot.startTime)),
            courtCount: 1,
            minPrice: slot.price,
          });
        }
      }
    }
    return [...byTimestamp.values()].sort((a, b) => a.key - b.key);
  }, [courtSlots, scopedCourts]);

  useEffect(() => {
    if (!matchId || matchStartTimestamp === null || !courtSlots || selectedDate !== matchDateKey || autoSelectedMatchTime.current) return;
    const matchingTime = times.find((time) => Math.abs(time.key - matchStartTimestamp) < 60_000);
    if (matchingTime) setSelectedTime(matchingTime.key);
    autoSelectedMatchTime.current = true;
  }, [matchDateKey, matchId, matchStartTimestamp, courtSlots, selectedDate, times]);

  useEffect(() => {
    if (!initialDateKey || !initialTime || !courtSlots || selectedDate !== initialDateKey || autoSelectedInitialTime.current) return;
    const matchingTime = times.find((time) => normalizeTimeLabel(time.timeLabel) === initialTime);
    if (matchingTime) setSelectedTime(matchingTime.key);
    autoSelectedInitialTime.current = true;
  }, [courtSlots, initialDateKey, initialTime, selectedDate, times]);

  const displayedTimes = useMemo(() => {
    if (!isMatchLocked || matchStartTimestamp === null) return times;
    return times.filter((time) => Math.abs(time.key - matchStartTimestamp) < 60_000);
  }, [isMatchLocked, matchStartTimestamp, times]);

  const availableCourts = useMemo(() => {
    if (selectedTime === null || !courtSlots) return [];
    return scopedCourts.flatMap((court) => {
      const slots = courtSlots.find((entry) => entry.courtId === court.id)?.slots ?? [];
      const slot = slots.find((item) => item.available && Math.abs(parseApiDateTime(item.startTime).getTime() - selectedTime) < 60_000);
      return slot ? [{ court, slot }] : [];
    }).sort((a, b) => a.slot.price - b.slot.price);
  }, [courtSlots, scopedCourts, selectedTime]);

  const nextAvailableDay = useMemo(() => {
    if (isMatchLocked) return null;
    return days.find((day) => day.dateKey > selectedDate && day.dateKey >= todayKey) ?? null;
  }, [days, selectedDate, todayKey, isMatchLocked]);

  const selectedTimeLabel = times.find((time) => time.key === selectedTime)?.timeLabel ?? "";

  function changeWeek(direction: -1 | 1) {
    if (isMatchLocked) return;
    const nextOffset = weekOffset + direction;
    const nextDate = addDaysToKey(baseDate, nextOffset * 7);
    setWeekOffset(nextOffset);
    setSelectedDate(nextDate);
    setSelectedTime(null);
  }

  function showAllCourts() {
    setAllCourtsOpen(true);
    const details = detailsRef.current;
    if (!details) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    details.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  function openCourt(courtId: number, startTime?: string) {
    const query = new URLSearchParams();
    query.set("date", selectedDate);
    if (startTime) query.set("startTime", startTime);
    if (matchId) query.set("matchId", matchId);
    router.push(`/courts/${courtId}?${query.toString()}`);
  }

  if (scopedCourts.length === 0) {
    const phoneHref = phoneNumber ? `tel:${phoneNumber.replace(/[^\d+]/g, "")}` : null;
    return (
      <section id="courts" className="sf-section sf-booking sf-anchor" aria-labelledby="sf-courts-title">
        <div className="sf-section-head">
          <div>
            <p className="sf-section-eyebrow">رزرو آنلاین</p>
            <h2 id="sf-courts-title" className="sf-section-title">زمین‌های قابل رزرو</h2>
          </div>
          <span className="sf-count">۰ زمین</span>
        </div>
        <div className="sf-zero-courts">
          <StorefrontEmpty
            icon={<CalendarIcon size={22} />}
            title="هنوز زمینی برای رزرو در این باشگاه ثبت نشده است"
            hint="به‌زودی زمین‌های این باشگاه برای رزرو در دسترس قرار می‌گیرد. تا آن زمان می‌توانی با باشگاه تماس بگیری."
            action={
              phoneHref ? (
                <a className="sf-btn sf-btn-primary" href={phoneHref}>
                  <PhoneIcon size={16} />
                  <span>تماس با باشگاه</span>
                </a>
              ) : undefined
            }
          />
        </div>
      </section>
    );
  }

  return (
    <section id="courts" className="sf-section sf-booking sf-anchor" aria-labelledby="sf-courts-title">
      <div className="sf-section-head">
        <div>
          <p className="sf-section-eyebrow">رزرو آنلاین</p>
          <h2 id="sf-courts-title" className="sf-section-title">
            {matchId ? "برای بازی‌ات زمان و زمین انتخاب کن" : "چه ساعتی بازی می‌کنی؟"}
          </h2>
          <p className="sf-booking-context">
            {matchId
              ? matchDetails?.preferredStartAt
                ? <>زمان پیشنهادی بازی: <strong>{formatMatchDate(matchDetails.preferredStartAt)}</strong>. زمین‌های آزاد همان زمان را انتخاب کن.</>
                : "اول ساعت دلخواهت را انتخاب کن؛ فقط زمین‌هایی نمایش داده می‌شوند که در همان زمان آزادند."
              : "روز و ساعت را انتخاب کن تا زمین‌های آزاد همان زمان را یک‌جا مقایسه کنی."}
          </p>
        </div>
        <span className="sf-count">
          {formatCount(scopedCourts.length)} زمین{activeSportName ? ` ${activeSportName}` : ""}
        </span>
      </div>

      <div className="sf-day-picker">
        <button
          type="button"
          className="sf-day-arrow"
          onClick={() => changeWeek(-1)}
          aria-label="هفته قبل"
          disabled={!canGoPrevious || isMatchLocked}
        >
          <ChevronRightIcon size={18} />
        </button>
        <div className="sf-day-strip" role="group" aria-label="انتخاب روز بازی">
          {days.map((day) => {
            const isToday = day.dateKey === todayKey;
            return (
              <button
                type="button"
                key={day.dateKey}
                className="sf-day-pill"
                aria-pressed={selectedDate === day.dateKey}
                disabled={day.dateKey < todayKey || (isMatchLocked && day.dateKey !== matchDateKey)}
                onClick={() => { setSelectedDate(day.dateKey); setSelectedTime(null); }}
              >
                <span className="sf-day-weekday">{isToday ? "امروز" : day.weekday}</span>
                <strong className="sf-day-number">{day.day}</strong>
                <small className="sf-day-month">{day.month}</small>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="sf-day-arrow"
          onClick={() => changeWeek(1)}
          aria-label="هفته بعد"
          disabled={isMatchLocked}
        >
          <ChevronLeftIcon size={18} />
        </button>
      </div>

      {isLoading ? (
        <div className="sf-slot-time-grid" aria-busy="true" aria-label="در حال دریافت سانس‌ها">
          {Array.from({ length: 8 }, (_, index) => <span className="sf-slot-skeleton" key={index} />)}
        </div>
      ) : error ? (
        <div className="sf-slot-error" role="alert">
          <Notice tone="error">دریافت سانس‌های این باشگاه انجام نشد.</Notice>
          <button type="button" className="sf-btn sf-btn-secondary" onClick={() => { void mutate(); }}>
            تلاش دوباره
          </button>
        </div>
      ) : isMatchLocked && displayedTimes.length === 0 ? (
        <Notice tone="info">
          برای زمان بازی ({formatMatchDate(matchDetails?.preferredStartAt ?? null)}) در این باشگاه زمین آزادی وجود ندارد. زمان بازی را تغییر بده یا باشگاه دیگری انتخاب کن. <Link href={`/matches/${matchId}/edit`}>ویرایش زمان بازی</Link>
        </Notice>
      ) : times.length === 0 ? (
        <div className="sf-slot-empty">
          <StorefrontEmpty
            icon={<ClockIcon size={20} />}
            title="در این روز سانس آزادی ثبت نشده است"
            hint="روز دیگری را انتخاب کن یا فهرست کامل زمین‌های باشگاه را ببین."
            action={
              <div className="sf-empty-actions">
                {nextAvailableDay ? (
                  <button
                    type="button"
                    className="sf-btn sf-btn-primary"
                    onClick={() => { setSelectedDate(nextAvailableDay.dateKey); setSelectedTime(null); }}
                  >
                    انتخاب {nextAvailableDay.weekday} {nextAvailableDay.day}
                  </button>
                ) : null}
                <button type="button" className="sf-btn sf-btn-secondary" onClick={showAllCourts}>
                  مشاهده همه زمین‌های باشگاه
                </button>
              </div>
            }
          />
        </div>
      ) : (
        <div className="sf-slot-time-grid" role="group" aria-label="انتخاب ساعت شروع">
          {displayedTimes.map((time) => {
            const range = formatTimeRange(time.startTime, time.endTime);
            const rangeStart = range.split(" (")[0];
            const rangeDuration = range.includes("(") ? range.slice(range.indexOf("(") + 1).replace(/\)$/, "") : "";
            return (
            <button
              type="button"
              key={time.key}
              className="sf-slot-time"
              aria-pressed={selectedTime === time.key}
              onClick={() => setSelectedTime(time.key)}
            >
              <strong className="sf-slot-time-value">{rangeStart}</strong>
              {rangeDuration ? <span className="sf-slot-duration">{rangeDuration}</span> : null}
              {hasMultipleCourts ? (
                <span className="sf-slot-count">{formatCount(time.courtCount)} زمین آزاد</span>
              ) : null}
              <small className="sf-slot-price">از {formatPrice(time.minPrice)}</small>
            </button>
            );
          })}
        </div>
      )}

      {selectedTime !== null ? (
        <div className="sf-available-courts" aria-live="polite">
          <div className="sf-available-head">
            <h3>زمین‌های آزاد ساعت {selectedTimeLabel}</h3>
            <button type="button" className="sf-clear-time" onClick={() => setSelectedTime(null)}>
              تغییر ساعت
            </button>
          </div>
          {availableCourts.length === 0 ? (
            <div className="sf-no-slots">این سانس دیگر در دسترس نیست. ساعت دیگری انتخاب کن.</div>
          ) : (
            <div className="sf-available-court-grid">
              {availableCourts.map(({ court, slot }) => (
                <article className="sf-available-court" key={court.id}>
                  <div className="sf-available-court-media">
                    <SmartImage
                      src={resolveMediaUrl(court.imageUrl)}
                      alt={court.name}
                      fallbackLabel={court.name.charAt(0)}
                    />
                  </div>
                  <div className="sf-available-court-body">
                    <div className="sf-available-court-title">
                      <h4>{court.name}</h4>
                      {court.ratingCount > 0 ? (
                        <span className="sf-court-rating">
                          <StarIcon size={13} filled />
                          {formatRating(court.averageRating)}
                        </span>
                      ) : null}
                    </div>
                    <p className="sf-available-court-time">{formatTime(parseApiDateTime(slot.startTime))} تا {formatTime(parseApiDateTime(slot.endTime))}</p>
                    <strong className="sf-available-court-price">{formatPrice(slot.price)}</strong>
                    {court.sportName || court.features.length ? (
                      <span className="sf-available-court-features">
                        {[
                          court.sportName ? `${court.sportName} · ${court.isIndoor ? "سرپوشیده" : "روباز"}` : null,
                          ...court.features.slice(0, 3),
                        ].filter(Boolean).join(" · ")}
                      </span>
                    ) : null}
                    <button type="button" className="sf-btn sf-btn-primary sf-btn-block" onClick={() => openCourt(court.id, slot.startTime)}>
                      انتخاب این زمین
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      ) : null}

      <section className="sf-all-courts-details sf-anchor" ref={detailsRef} aria-label="همه زمین‌های باشگاه">
        <div className="sf-all-courts-row">
          <button
            type="button"
            className="sf-all-courts-toggle"
            aria-expanded={allCourtsOpen}
            aria-controls="sf-all-courts-list"
            onClick={() => setAllCourtsOpen((open) => !open)}
          >
            <span>مشاهده همه زمین‌های باشگاه</span>
            <span className="sf-summary-count">{formatCount(scopedCourts.length)} زمین</span>
            <ChevronDownIcon size={18} className={allCourtsOpen ? "sf-chevron is-open" : "sf-chevron"} />
          </button>
        </div>
        {allCourtsOpen ? (
          <ul id="sf-all-courts-list" className="sf-court-grid" aria-label="همه زمین‌های باشگاه">
            {scopedCourts.map((court) => (
              <li key={court.id}>
                <article className="sf-all-court-card">
                  <div className="sf-court-media">
                    {court.isFeatured ? <span className="sf-court-badge">ویژه</span> : null}
                    <SmartImage
                      src={resolveMediaUrl(court.imageUrl)}
                      alt={court.name}
                      fallbackLabel={court.name.charAt(0)}
                    />
                  </div>
                  <div className="sf-court-body">
                    <h4 className="sf-court-name">{court.name}</h4>
                    <p className="sf-court-price">{formatPrice(court.hourlyRate)} <span>در ساعت</span></p>
                    <ul className="sf-chips">
                      {court.sportName ? (
                        <li className="sf-chip">{court.sportName} · {court.isIndoor ? "سرپوشیده" : "روباز"}</li>
                      ) : null}
                      {court.features.slice(0, 3).map((feature) => <li className="sf-chip" key={feature}>{feature}</li>)}
                    </ul>
                    <button type="button" className="sf-all-court-link" onClick={() => openCourt(court.id)}>
                      مشاهده تقویم و سانس‌ها
                      <ChevronLeftIcon size={15} />
                    </button>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </section>
  );
}

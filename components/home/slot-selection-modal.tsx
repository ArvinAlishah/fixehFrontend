"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { formatDay, formatPrice, dateKeyToDate } from "@/lib/format";
import type { FeaturedClub } from "@/lib/types";
import { fetchClubAvailability, type ClubAvailability } from "./availability";
import { CalendarIcon, PinIcon } from "./icons";
import { ModalShell } from "./modal-shell";

type SlotSelectionModalProps = {
  club: FeaturedClub;
  dateKey: string;
  initialTime?: string;
  fallback?: ClubAvailability;
  onClose: () => void;
};

export function SlotSelectionModal({
  club,
  dateKey,
  initialTime,
  fallback,
  onClose,
}: SlotSelectionModalProps) {
  const router = useRouter();
  const [selectedStart, setSelectedStart] = useState<string | null>(initialTime ?? null);

  const { data, error, isLoading, mutate } = useSWR<ClubAvailability>(
    ["slot-modal", club.id, dateKey],
    () => fetchClubAvailability(club, dateKey),
    {
      fallbackData: fallback,
      revalidateOnMount: !fallback,
      revalidateIfStale: false,
      shouldRetryOnError: false,
    },
  );

  useEffect(() => {
    if (!data) return;
    setSelectedStart((current) => {
      if (current) {
        const match = data.slots.find((slot) => slot.startTime === current);
        return match?.available ? current : null;
      }
      if (initialTime) {
        const match = data.slots.find((slot) => slot.startTime === initialTime);
        if (match?.available) return initialTime;
      }
      return null;
    });
  }, [data, initialTime]);

  const slots = data?.slots ?? [];
  const selected = selectedStart
    ? slots.find((slot) => slot.startTime === selectedStart && slot.available) ?? null
    : null;
  const area = data?.area ?? fallback?.area ?? "";
  const dateLabel = formatDay(dateKeyToDate(dateKey));

  function handleConfirm() {
    if (!selected) return;
    const courtId = selected.courtId;
    const query = new URLSearchParams({ date: dateKey, startTime: selected.startTime });
    onClose();
    router.push(`/courts/${courtId}?${query.toString()}`);
  }

  return (
    <ModalShell titleId="slot-modal-title" onClose={onClose} className="fx-slot-modal">
      <header className="fx-modal-head fx-slot-head">
        <span className="fx-modal-kicker">
          <CalendarIcon size={15} />
          <span>{dateLabel}</span>
        </span>
        <h2 id="slot-modal-title" className="fx-modal-title">
          {club.name}
        </h2>
        <p className="fx-modal-subtitle">
          <PinIcon size={15} />
          <span>
            {club.cityName}
            {area && area !== club.cityName ? `، ${area}` : ""}
          </span>
        </p>
      </header>

      <div className="fx-modal-body">
        <div className="fx-modal-body-head">
          <h3 className="fx-modal-section-title">سانس‌های این روز</h3>
          {!isLoading && !error ? (
            <span className="fx-modal-count">
              {new Intl.NumberFormat("fa-IR").format(slots.filter((slot) => slot.available).length)} سانس آزاد
            </span>
          ) : null}
        </div>

        {isLoading ? (
          <div className="fx-slot-grid" aria-busy="true" aria-label="در حال دریافت سانس‌ها">
            {Array.from({ length: 9 }, (_, index) => (
              <span key={index} className="fx-skeleton fx-slot-skeleton" />
            ))}
          </div>
        ) : error ? (
          <div className="fx-modal-state" role="alert">
            <p>دریافت سانس‌های این باشگاه ناموفق بود.</p>
            <button type="button" className="fx-state-action" onClick={() => void mutate()}>
              تلاش دوباره
            </button>
          </div>
        ) : slots.length === 0 ? (
          <div className="fx-modal-state">
            <p>برای این روز سانسی ثبت نشده است. روز دیگری را از صفحه اصلی انتخاب کنید.</p>
          </div>
        ) : (
          <div className="fx-slot-grid" role="group" aria-label="انتخاب سانس">
            {slots.map((slot) => {
              if (!slot.available) {
                return (
                  <button
                    key={slot.startTime}
                    type="button"
                    className="fx-slot-btn is-booked"
                    disabled
                    aria-label={`${slot.timeLabel} رزرو شده`}
                  >
                    <span className="fx-slot-time">{slot.timeLabel}</span>
                    <span className="fx-slot-booked">رزرو شده</span>
                  </button>
                );
              }
              const isSelected = selectedStart === slot.startTime;
              return (
                <button
                  key={slot.startTime}
                  type="button"
                  className="fx-slot-btn"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedStart(slot.startTime)}
                >
                  <span className="fx-slot-time">{slot.timeLabel}</span>
                  <span className="fx-slot-price">{formatPrice(slot.price)}</span>
                  <span className="fx-slot-court">{slot.courtName}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <footer className="fx-modal-footer">
        <div className="fx-modal-selection" aria-live="polite">
          {selected ? (
            <>
              <span className="fx-selection-label">سانس انتخابی</span>
              <strong className="fx-selection-value">
                {selected.timeLabel} · {formatPrice(selected.price)}
              </strong>
            </>
          ) : (
            <span className="fx-selection-empty">یک سانس آزاد را انتخاب کنید</span>
          )}
        </div>
        <button type="button" className="fx-modal-confirm" disabled={!selected} onClick={handleConfirm}>
          تأیید و ادامه رزرو
        </button>
      </footer>
    </ModalShell>
  );
}

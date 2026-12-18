"use client";

import { addDaysToKey, formatCount, formatPrice, formatRating } from "@/lib/format";
import type { FeaturedClub } from "@/lib/types";
import { minOpenPrice, openSlots, type ClubAvailability } from "./availability";
import { ClockIcon } from "./clock-icon";
import { PinIcon, StarIcon } from "./icons";

type ClubCardProps = {
  club: FeaturedClub;
  availability: ClubAvailability | undefined;
  dateKey: string;
  isToday: boolean;
  isLoading: boolean;
  onOpen: (options?: { initialTime?: string; dateKey?: string }) => void;
};

export function ClubCard({
  club,
  availability,
  dateKey,
  isToday,
  isLoading,
  onOpen,
}: ClubCardProps) {
  const open = openSlots(availability);
  const allSlots = availability?.slots ?? [];
  const discountCount = open.filter((slot) => slot.discounted).length;
  const dayWord = isToday ? "امشب" : "این روز";

  let statusTone: "available" | "limited" | "full" | "loading" = "loading";
  let statusText = "در حال بررسی سانس‌ها…";
  if (!isLoading) {
    if (open.length === 0) {
      statusTone = "full";
      statusText = `تکمیل ظرفیت ${isToday ? "امشب" : "این روز"}`;
    } else if (open.length === 1) {
      statusTone = "limited";
      statusText = `فقط ۱ سانس خالی (${open[0].timeLabel})`;
    } else {
      statusTone = "available";
      statusText = `${dayWord} ${formatCount(open.length)} سانس خالی`;
    }
  }

  const lowestPrice = minOpenPrice(availability);
  const price = lowestPrice ?? club.minHourlyRate;
  const pricePrefix = lowestPrice === null && !isLoading && price !== null ? "شروع از " : "";
  const isFull = !isLoading && open.length === 0;
  const extraCount = Math.max(0, open.length - 3);

  return (
    <article className={`fx-club-card${isFull ? " is-full" : ""}`}>
      <button
        type="button"
        className="fx-club-hit"
        onClick={() => onOpen()}
        aria-label={`مشاهده همه سانس‌های ${club.name}`}
      />

      <div className="fx-club-media" aria-hidden="true">
        {club.coverImageUrl ? (
          <img
            src={club.coverImageUrl}
            alt=""
            width={720}
            height={405}
            loading="lazy"
          />
        ) : (
          <div className="fx-club-media-fallback">
            <span className="fx-fallback-court-line fx-fallback-line-one" />
            <span className="fx-fallback-court-line fx-fallback-line-two" />
            <span className="fx-fallback-court-line fx-fallback-line-three" />
            <span className="fx-fallback-label">زمین پدل</span>
          </div>
        )}
        {club.isFeatured ? <span className="fx-club-featured">منتخب فیکسه</span> : null}
      </div>

      <div className="fx-club-body">
        <div className="fx-club-top">
          <span className={`fx-status fx-status-${statusTone}`}>
            <span className="fx-status-dot" aria-hidden="true" />
            {statusText}
          </span>
          <span className="fx-rating" aria-label={`امتیاز ${formatRating(club.averageRating)} از ۵`}>
            <StarIcon size={14} />
            <span>{formatRating(club.averageRating)}</span>
          </span>
        </div>

        <div className="fx-club-heading">
          <h3 className="fx-club-name">{club.name}</h3>
          <p className="fx-club-meta">
            <PinIcon size={14} />
            <span>
              {club.cityName}
              {availability?.area && availability.area !== club.cityName ? `، ${availability.area}` : ""}
            </span>
          </p>
        </div>

        <div className="fx-club-slots" aria-label="سانس‌های خالی نزدیک">
          {isLoading ? (
            <>
              <span className="fx-skeleton fx-skeleton-chip" />
              <span className="fx-skeleton fx-skeleton-chip" />
              <span className="fx-skeleton fx-skeleton-chip" />
            </>
          ) : open.length > 0 ? (
            <>
              {open.slice(0, 3).map((slot) => (
                <button
                  key={slot.startTime}
                  type="button"
                  className="fx-time-chip"
                  onClick={(event) => {
                    event.stopPropagation();
                    onOpen({ initialTime: slot.startTime });
                  }}
                  aria-label={`انتخاب سانس ${slot.timeLabel} در ${club.name}`}
                >
                  <ClockIcon size={13} />
                  <span>{slot.timeLabel}</span>
                </button>
              ))}
              {extraCount > 0 ? (
                <button
                  type="button"
                  className="fx-more-chip"
                  onClick={(event) => {
                    event.stopPropagation();
                    onOpen();
                  }}
                >
                  +{formatCount(extraCount)} سانس دیگر
                </button>
              ) : null}
            </>
          ) : (
            <span className="fx-no-slots">
              {allSlots.length > 0 ? "برای این روز سانس خالی نمانده است." : "برای این روز سانسی ثبت نشده است."}
            </span>
          )}
        </div>

        {discountCount > 0 ? (
          <span className="fx-discount-chip">{formatCount(discountCount)} سانس دارای تخفیف</span>
        ) : null}

        <div className="fx-club-footer">
          <div className="fx-club-price">
            <span className="fx-price-value">
              {isLoading ? (
                <span className="fx-skeleton fx-skeleton-price" />
              ) : price !== null ? (
                `${pricePrefix}${formatPrice(price)}`
              ) : (
                "تماس با باشگاه"
              )}
            </span>
            <span className="fx-price-unit">هر سانس ۹۰ دقیقه‌ای</span>
          </div>
          <button
            type="button"
            className="fx-club-cta"
            disabled={isLoading}
            onClick={(event) => {
              event.stopPropagation();
              if (isFull) {
                onOpen({ dateKey: addDaysToKey(dateKey, 1) });
              } else {
                onOpen();
              }
            }}
          >
            {isFull ? "مشاهده فردا" : "همه سانس‌ها"}
          </button>
        </div>
      </div>
    </article>
  );
}

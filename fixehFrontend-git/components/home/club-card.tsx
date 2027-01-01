"use client";

import Link from "next/link";
import { formatCount, formatPrice, resolveMediaUrl } from "@/lib/format";
import type { FeaturedClub } from "@/lib/types";
import { openSlots, type ClubAvailability } from "./availability";

type ClubCardProps = {
  club: FeaturedClub;
  availability: ClubAvailability | undefined;
  dateKey: string;
  isToday?: boolean;
  isLoading: boolean;
  preferredTime?: string;
  sportId?: number | null;
  sportName?: string | null;
};

function normalizeTimeLabel(label: string): string {
  return label.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
}

export function ClubCard({
  club,
  availability,
  dateKey,
  isLoading,
  preferredTime = "all",
  sportId = null,
  sportName = null,
}: ClubCardProps) {
  const matchingSlots = openSlots(availability).filter((slot) => {
    if (preferredTime === "all") return true;
    return normalizeTimeLabel(slot.timeLabel) === preferredTime;
  });
  const freeCourtCount = new Set(matchingSlots.map((slot) => slot.courtId)).size;
  const hasAvailability = Boolean(availability) && !isLoading;
  const showBadge = hasAvailability && freeCourtCount > 0;
  const coverImageUrl = resolveMediaUrl(club.coverImageUrl);

  const lowestPrice = matchingSlots.length ? Math.min(...matchingSlots.map((slot) => slot.price)) : null;
  const price = lowestPrice ?? club.minHourlyRate;

  const meta = [availability?.area || club.cityName, club.tags[0]].filter(Boolean).join(" · ");
  const deepLink = `/clubs/${club.id}?date=${encodeURIComponent(dateKey)}${
    preferredTime !== "all" ? `&time=${encodeURIComponent(preferredTime)}` : ""
  }${sportId ? `&sportId=${sportId}` : ""}`;

  return (
    <article className="fx-club-card">
      <Link href={deepLink} className="fx-club-media" aria-label={`مشاهده‌ی ${club.name}`}>
        {coverImageUrl ? (
          <img
            src={coverImageUrl}
            alt=""
            width={720}
            height={450}
            loading="lazy"
          />
        ) : (
          <div className="fx-club-media-fallback" aria-hidden="true">
            <span className="fx-fallback-court-line fx-fallback-line-one" />
            <span className="fx-fallback-court-line fx-fallback-line-two" />
            <span className="fx-fallback-court-line fx-fallback-line-three" />
            <span className="fx-fallback-label">{sportName ? `زمین ${sportName}` : "زمین ورزشی"}</span>
          </div>
        )}
        {showBadge ? (
          <span className="fx-club-badge">
            <span className="fx-club-badge-dot" aria-hidden="true" />
            {formatCount(freeCourtCount)} زمین آزاد
          </span>
        ) : null}
      </Link>

      <div className="fx-club-body">
        <h3 className="fx-club-name">
          <Link href={deepLink}>{club.name}</Link>
        </h3>
        <p className="fx-club-meta">{meta}</p>

        <div className="fx-club-footer">
          <div className="fx-club-price">
            {isLoading ? (
              <span className="fx-skeleton fx-skeleton-price" />
            ) : price !== null ? (
              <>
                <span className="fx-price-value">{formatPrice(price)}</span>
                <span className="fx-price-unit">/ ساعت</span>
              </>
            ) : (
              <span className="fx-price-value">تماس با باشگاه</span>
            )}
          </div>
          <Link href={deepLink} className="fx-club-cta">
            انتخاب سانس
            <span className="fx-club-cta-arrow" aria-hidden="true">←</span>
          </Link>
        </div>
      </div>
    </article>
  );
}

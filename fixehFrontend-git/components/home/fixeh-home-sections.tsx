"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import useSWR from "swr";
import { normalizeBatchAvailability } from "@/lib/court-api";
import { apiMutate } from "@/lib/fetcher";
import { toPersianDigits } from "@/lib/jalali";
import {
  formatClock24,
  formatRatingLabel,
  formatTomanAmount,
  formatTomanPerHour,
} from "./fixeh-home-data";
import type {
  HomeClubCard,
  HomeCourtCard,
  HomeOpenMatchCard,
  HomeSportKey,
  HomeTournamentCard,
} from "./fixeh-home-types";
import { ArrowLeftIcon, StarIcon } from "./fixeh-home-icons";

export function CourtSchematicSvg() {
  return (
    <svg
      className="fxh-court-svg"
      viewBox="0 0 320 200"
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="34" y="26" width="252" height="148" rx="4" />
      <line x1="160" y1="26" x2="160" y2="174" />
      <line x1="94" y1="100" x2="226" y2="100" />
    </svg>
  );
}

function CourtVisual({ imageUrl, alt }: { imageUrl: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="fxh-visual-frame">
      <CourtSchematicSvg />
      {imageUrl && !failed ? (
        <img
          src={imageUrl}
          alt={alt}
          loading="lazy"
          decoding="async"
          className="fxh-visual-img"
          onError={() => setFailed(true)}
        />
      ) : null}
    </div>
  );
}

function SectionHeader({ id, title, href }: { id: string; title: string; href: string }) {
  return (
    <div className="fxh-section-head">
      <h2 id={id} className="fxh-section-title">
        {title}
      </h2>
      <Link href={href} className="fxh-all-link">
        <span>همه</span>
        <ArrowLeftIcon size={16} />
      </Link>
    </div>
  );
}

function SkeletonCards({ variant }: { variant: "court" | "match" | "club" }) {
  return (
    <>
      {Array.from({ length: 4 }).map((_, index) => (
        <div
          key={index}
          className={`fxh-card fxh-skeleton-card fxh-skeleton-${variant}`}
          aria-hidden="true"
        >
          {variant !== "match" ? <div className="fxh-skeleton-frame" /> : null}
          <div className="fxh-skeleton-line fxh-skeleton-line-lg" />
          <div className="fxh-skeleton-line" />
          {variant === "court" ? <div className="fxh-skeleton-line" /> : null}
          <div className="fxh-skeleton-pill" />
        </div>
      ))}
    </>
  );
}

type RailProps = {
  id: string;
  label: string;
  itemCount: number;
  isEmpty: boolean;
  emptyMessage: string;
  emptyActionLabel: string;
  onEmptyAction: () => void;
  isLoading: boolean;
  skeletonVariant: "court" | "match" | "club";
  children: ReactNode;
};

const RAIL_PAGES = 3;

function HorizontalRail({
  id,
  label,
  itemCount,
  isEmpty,
  emptyMessage,
  emptyActionLabel,
  onEmptyAction,
  isLoading,
  skeletonVariant,
  children,
}: RailProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeDot, setActiveDot] = useState(0);
  const [canScroll, setCanScroll] = useState(false);

  const updateActiveDot = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setCanScroll(max > 1);
    if (max <= 1) {
      setActiveDot(0);
      return;
    }
    const progress = Math.min(1, Math.max(0, Math.abs(el.scrollLeft) / max));
    setActiveDot(Math.round(progress * (RAIL_PAGES - 1)));
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    updateActiveDot();
    el.addEventListener("scroll", updateActiveDot, { passive: true });
    const observer = new ResizeObserver(updateActiveDot);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", updateActiveDot);
      observer.disconnect();
    };
  }, [updateActiveDot, itemCount, isLoading, isEmpty]);

  const handleDotClick = (index: number) => {
    const el = trackRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    if (max <= 0) return;
    const ratio = index / (RAIL_PAGES - 1);
    const sign = el.scrollLeft <= 0 ? -1 : 1;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: sign * max * ratio, behavior: prefersReduced ? "auto" : "smooth" });
  };

  const handleTrackKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const el = trackRef.current;
    if (!el) return;
    event.preventDefault();
    const step = Math.max(260, el.clientWidth * 0.5);
    const baseSign = el.scrollLeft <= 0 ? 1 : -1;
    const delta = baseSign * (event.key === "ArrowLeft" ? -step : step);
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: delta, behavior: prefersReduced ? "auto" : "smooth" });
  };

  if (isLoading) {
    return (
      <div className="fxh-rail-wrap">
        <div className="fxh-rail" aria-busy="true" aria-label={`در حال بارگذاری ${label}`}>
          <SkeletonCards variant={skeletonVariant} />
        </div>
      </div>
    );
  }

  if (isEmpty) {
    return (
      <div className="fxh-rail-wrap">
        <div className="fxh-empty" role="status">
          <p className="fxh-empty-text">{emptyMessage}</p>
          <button type="button" className="fxh-empty-action" onClick={onEmptyAction}>
            {emptyActionLabel}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fxh-rail-wrap">
      <div
        ref={trackRef}
        id={id}
        className="fxh-rail"
        role="region"
        aria-label={`${label} — اسلایدر`}
        tabIndex={0}
        onKeyDown={handleTrackKeyDown}
      >
        {children}
      </div>
      {canScroll ? (
        <div className="fxh-dots" role="group" aria-label={`صفحه‌های ${label}`}>
          {Array.from({ length: RAIL_PAGES }, (_, index) => {
            const active = activeDot === index;
            return (
              <button
                key={index}
                type="button"
                className={`fxh-dot-btn ${active ? "is-active" : ""}`}
                aria-label={`صفحه ${toPersianDigits(index + 1)}`}
                aria-current={active ? "true" : undefined}
                onClick={() => handleDotClick(index)}
              >
                <span className="fxh-dot" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function CourtCard({ court, availableSlots }: { court: HomeCourtCard; availableSlots?: number }) {
  const ratingLabel = formatRatingLabel(court.rating);
  const ratingAria = court.rating > 0 ? `امتیاز ${ratingLabel} از ۵` : "بدون امتیاز";
  return (
    <article className="fxh-card fxh-court-card">
      <CourtVisual imageUrl={court.imageUrl} alt={`${court.name} در ${court.clubName}`} />
      <div className="fxh-card-body">
        <div className="fxh-card-head">
          <h3 className="fxh-card-title">
            <Link href={court.href} className="fxh-card-link" aria-label={`${court.name}، ${court.clubName}`}>
              {court.name}
            </Link>
          </h3>
          <span className="fxh-rating" role="img" aria-label={ratingAria}>
            <span className="fxh-rating-num" aria-hidden="true">
              {ratingLabel}
            </span>
            <StarIcon size={13} className="fxh-star" />
          </span>
        </div>
        <p className="fxh-card-meta">
          <Link href={court.clubHref} className="fxh-card-club-link">
            {court.clubName}
          </Link>{" "}
          · {court.isIndoor ? "سرپوشیده" : "روباز"}
        </p>
        <div className="fxh-court-price-row">
          <p className="fxh-card-price">{formatTomanPerHour(court.pricePerHour)}</p>
          {typeof availableSlots === "number" ? (
            <span
              className="fxh-live-slots"
              data-empty={availableSlots === 0 ? "true" : undefined}
              aria-label={`${toPersianDigits(availableSlots)} سانس آزاد`}
            >
              <span className="fxh-live-dot" aria-hidden="true" />
              {availableSlots > 0 ? `${toPersianDigits(availableSlots)} سانس آزاد` : "تکمیل"}
            </span>
          ) : null}
        </div>
        {court.features.length > 0 ? (
          <div className="fxh-slots" role="group" aria-label={`امکانات ${court.name}`}>
            {court.features.slice(0, 3).map((feature) => (
              <span key={feature} className="fxh-slot">
                {feature}
              </span>
            ))}
          </div>
        ) : null}
        <div className="fxh-court-actions">
          <Link href={court.href} className="fxh-court-cta">
            <span>رزرو</span>
            <ArrowLeftIcon size={15} />
          </Link>
        </div>
      </div>
    </article>
  );
}

function OpenMatchCard({ match }: { match: HomeOpenMatchCard }) {
  const slots = Array.from({ length: match.capacity }, (_, index) => index);
  const shareText =
    match.sharePerPlayer > 0 ? `سهم تو ${formatTomanAmount(match.sharePerPlayer)}` : "سهم تو رایگان";
  return (
    <article className="fxh-card fxh-match-card">
      <div className="fxh-match-head">
        <div className="fxh-match-when">
          <h3 className="fxh-card-title">
            {match.dayLabel}
            {match.time24 ? ` ${formatClock24(match.time24)}` : ""}
          </h3>
          <p className="fxh-card-meta">
            {match.clubName}
            {match.cityName ? ` · ${match.cityName}` : ""}
          </p>
        </div>
        <span className="fxh-skill-pill">{match.levelLabel}</span>
      </div>

      <div className="fxh-match-meta">
        <div
          className="fxh-avatars"
          role="group"
          aria-label={`${toPersianDigits(match.filled)} از ${toPersianDigits(match.capacity)} بازیکن`}
        >
          {slots.map((index) => {
            const filled = index < match.filled;
            return (
              <span
                key={index}
                className={`fxh-avatar ${filled ? "is-filled" : ""}`}
                role="img"
                aria-label={filled ? `بازیکن ${toPersianDigits(index + 1)}` : "جایگاه خالی"}
              >
                {filled ? (match.playerInitials[index] ?? "•") : "+"}
              </span>
            );
          })}
        </div>
        <span className="fxh-match-share">{shareText}</span>
      </div>

      <Link href={match.href} className="fxh-join-btn fxh-card-link">
        <span>پیوستن · {toPersianDigits(match.remaining)} جا مانده</span>
      </Link>
    </article>
  );
}

function ClubCard({ club }: { club: HomeClubCard }) {
  return (
    <article className="fxh-card fxh-club-card">
      <CourtVisual imageUrl={club.imageUrl} alt={`باشگاه ${club.name}`} />
      <div className="fxh-card-body">
        <h3 className="fxh-card-title">{club.name}</h3>
        <p className="fxh-card-meta">
          {club.cityName}
          {club.amenity ? ` · ${club.amenity}` : ""}
        </p>
        <div className="fxh-club-cta-row">
          <Link href={club.href} className="fxh-club-cta fxh-card-link" aria-label={`انتخاب سانس در ${club.name}`}>
            <span>انتخاب سانس</span>
            <ArrowLeftIcon size={14} />
          </Link>
        </div>
      </div>
    </article>
  );
}

type SectionsProps = {
  activeSport: HomeSportKey;
  filteredCourts: HomeCourtCard[];
  filteredMatches: HomeOpenMatchCard[];
  filteredClubs: HomeClubCard[];
  tournaments: HomeTournamentCard[];
  availabilityDate: string;
  availabilityTime: string;
  onClearFilters: () => void;
  onShowPadel: () => void;
  isLoading: boolean;
  isError: boolean;
  isInitialError: boolean;
  onRetry: () => void;
};

function TournamentCard({ tournament }: { tournament: HomeTournamentCard }) {
  return (
    <article className="fxh-card fxh-club-card fxh-tournament-card">
      <CourtVisual imageUrl={tournament.imageUrl} alt={`تورنمنت ${tournament.title}`} />
      <div className="fxh-card-body">
        <div className="fxh-card-head">
          <h3 className="fxh-card-title">
            <Link href={tournament.href} className="fxh-card-link">
              {tournament.title}
            </Link>
          </h3>
          {tournament.statusLabel ? <span className="fxh-skill-pill">{tournament.statusLabel}</span> : null}
        </div>
        <p className="fxh-card-meta">
          {[tournament.clubName, tournament.cityName].filter(Boolean).join(" · ")}
        </p>
        <div className="fxh-tournament-meta">
          <span>{tournament.startLabel}</span>
          <span className="fxh-tournament-price">
            {tournament.entryFee > 0 ? `${formatTomanAmount(tournament.entryFee)} تومان` : "ورود رایگان"}
          </span>
        </div>
      </div>
    </article>
  );
}

export function FixehHomeSections({
  activeSport,
  filteredCourts,
  filteredMatches,
  filteredClubs,
  tournaments,
  availabilityDate,
  availabilityTime,
  onClearFilters,
  onShowPadel,
  isLoading,
  isError,
  isInitialError,
  onRetry,
}: SectionsProps) {
  const sportIsNotPadel = activeSport !== "padel";
  const courtIdsKey = useMemo(
    () => [...new Set(filteredCourts.map((court) => court.courtId).filter((id) => Number.isFinite(id) && id > 0))].sort((a, b) => a - b).join(","),
    [filteredCourts],
  );
  const { data: availabilityRaw } = useSWR(
    courtIdsKey ? ["home-court-availability", availabilityDate, availabilityTime, courtIdsKey] : null,
    async () => {
      const courtIds = courtIdsKey.split(",").map(Number).filter((id) => Number.isFinite(id) && id > 0);
      return apiMutate<unknown>("courts/availability/batch", {
        courtIds,
        date: availabilityDate,
        ...(availabilityTime !== "all" ? { time: availabilityTime } : {}),
      }, "POST");
    },
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );
  const availabilityByCourt = useMemo(() => {
    const map = new Map<number, number>();
    for (const row of normalizeBatchAvailability(availabilityRaw)) map.set(row.courtId, row.availableSlotsCount);
    return map;
  }, [availabilityRaw]);

  if (isInitialError) {
    return (
      <div id="fxh-results" className="fxh-sections">
        <div className="fxh-error-state" role="alert">
          <h2 className="fxh-error-state-title">اطلاعات صفحه در دسترس نیست</h2>
          <p className="fxh-error-state-desc">
            ارتباط با سرور برقرار نشد. لطفاً چند لحظه بعد دوباره تلاش کنید؛ هیچ داده‌ای به‌صورت ساختگی نمایش داده نمی‌شود.
          </p>
          <button type="button" className="fxh-error-state-btn" onClick={onRetry}>
            تلاش دوباره
          </button>
        </div>
      </div>
    );
  }

  return (
    <div id="fxh-results" className="fxh-sections">
      {isError ? (
        <div className="fxh-inline-alert" role="alert">
          <span>دریافت اطلاعات به‌روز ممکن نشد؛ نتایج نمایش‌داده‌شده ممکن است قدیمی باشند.</span>
          <button type="button" className="fxh-alert-retry" onClick={onRetry}>
            تلاش دوباره
          </button>
        </div>
      ) : null}

      <section id="courts-section" className="fxh-section" aria-labelledby="fxh-courts-title">
        <SectionHeader id="fxh-courts-title" title="زمین‌های موجود" href="/clubs" />
        <HorizontalRail
          id="fxh-courts-rail"
          label="زمین‌های موجود"
          itemCount={filteredCourts.length}
          isEmpty={filteredCourts.length === 0}
          isLoading={isLoading}
          skeletonVariant="court"
          emptyMessage={
            sportIsNotPadel ? "هنوز زمینی برای این ورزش ثبت نشده است." : "زمینی با این فیلترها پیدا نشد."
          }
          emptyActionLabel={sportIsNotPadel ? "نمایش زمین‌های پدل" : "پاک کردن فیلترها"}
          onEmptyAction={sportIsNotPadel ? onShowPadel : onClearFilters}
        >
          {filteredCourts.map((court) => (
            <CourtCard key={court.id} court={court} availableSlots={availabilityByCourt.get(court.courtId)} />
          ))}
        </HorizontalRail>
      </section>

      <section id="matches-section" className="fxh-section" aria-labelledby="fxh-matches-title">
        <SectionHeader id="fxh-matches-title" title="بازی‌هایی که یار می‌خواهند" href="/matches" />
        <HorizontalRail
          id="fxh-matches-rail"
          label="بازی‌هایی که یار می‌خواهند"
          itemCount={filteredMatches.length}
          isEmpty={filteredMatches.length === 0}
          isLoading={isLoading}
          skeletonVariant="match"
          emptyMessage={
            sportIsNotPadel
              ? "برای این ورزش هنوز بازی آزادی ثبت نشده است."
              : "بازی‌ای با این فیلترها پیدا نشد."
          }
          emptyActionLabel={sportIsNotPadel ? "نمایش زمین‌های پدل" : "پاک کردن فیلترها"}
          onEmptyAction={sportIsNotPadel ? onShowPadel : onClearFilters}
        >
          {filteredMatches.map((match) => (
            <OpenMatchCard key={match.id} match={match} />
          ))}
        </HorizontalRail>
      </section>

      <section id="clubs-section" className="fxh-section" aria-labelledby="fxh-clubs-title">
        <SectionHeader id="fxh-clubs-title" title="باشگاه‌ها" href="/clubs" />
        <HorizontalRail
          id="fxh-clubs-rail"
          label="باشگاه‌ها"
          itemCount={filteredClubs.length}
          isEmpty={filteredClubs.length === 0}
          isLoading={isLoading}
          skeletonVariant="club"
          emptyMessage="باشگاهی با این فیلترها پیدا نشد."
          emptyActionLabel="پاک کردن فیلترها"
          onEmptyAction={onClearFilters}
        >
          {filteredClubs.map((club) => (
            <ClubCard key={club.id} club={club} />
          ))}
        </HorizontalRail>
      </section>

      <section id="tournaments-section" className="fxh-section" aria-labelledby="fxh-tournaments-title">
        <SectionHeader id="fxh-tournaments-title" title="تورنمنت‌ها" href="/tournaments" />
        <HorizontalRail
          id="fxh-tournaments-rail"
          label="تورنمنت‌ها"
          itemCount={tournaments.length}
          isEmpty={tournaments.length === 0}
          isLoading={isLoading}
          skeletonVariant="club"
          emptyMessage="هنوز تورنمنتی در باشگاه‌ها ثبت نشده است."
          emptyActionLabel="مشاهده همه تورنمنت‌ها"
          onEmptyAction={() => {
            window.location.assign("/tournaments");
          }}
        >
          {tournaments.map((tournament) => (
            <TournamentCard key={tournament.id} tournament={tournament} />
          ))}
        </HorizontalRail>
      </section>
    </div>
  );
}

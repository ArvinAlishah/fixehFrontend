"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { addDaysToKey, formatDayTile } from "@/lib/format";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import type { FeaturedClub, HomeData } from "@/lib/types";
import {
  fetchAvailabilityMap,
  openSlots,
  type ClubAvailability,
} from "./availability";
import { ClubCard } from "./club-card";
import { HeroSearch } from "./hero-search";
import { QuickFilters, type QuickFilterValue } from "./quick-filters";
import { ServicesSection } from "./services-section";
import { SlotSelectionModal } from "./slot-selection-modal";

type HomeExperienceProps = {
  initialHome: HomeData | null;
  initialAvailability: Record<number, ClubAvailability>;
  todayKey: string;
};

type AvailabilityState = {
  key: string;
  map: Record<number, ClubAvailability>;
};

export function HomeExperience({ initialHome, initialAvailability, todayKey }: HomeExperienceProps) {
  const [city, setCity] = useState("all");
  const [dateKey, setDateKey] = useState(todayKey);
  const [quickFilter, setQuickFilter] = useState<QuickFilterValue>("all");
  const [modal, setModal] = useState<{ clubId: number; dateKey: string; initialTime?: string } | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [availabilityState, setAvailabilityState] = useState<AvailabilityState | null>(() => {
    if (Object.keys(initialAvailability).length > 0 && initialHome?.clubs.length) {
      return {
        key: `${todayKey}:${initialHome.clubs.map((club) => club.id).join(",")}`,
        map: initialAvailability,
      };
    }
    return null;
  });
  const [availabilityErrorKey, setAvailabilityErrorKey] = useState<string | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const {
    data: homeData,
    error: homeError,
    isLoading: isHomeLoading,
    mutate: retryHome,
  } = useSWR<HomeData>(proxyPath("home?count=12"), apiFetcher, {
    fallbackData: initialHome ?? undefined,
    revalidateOnMount: !initialHome,
    revalidateIfStale: !initialHome,
    shouldRetryOnError: false,
  });

  const clubs = useMemo(() => homeData?.clubs ?? [], [homeData]);
  const clubsKey = useMemo(() => clubs.map((club) => club.id).join(","), [clubs]);
  const currentAvailabilityKey = clubs.length ? `${dateKey}:${clubsKey}` : "";
  const hasServerSnapshot = dateKey === todayKey && Object.keys(initialAvailability).length > 0;

  useEffect(() => {
    if (!clubs.length) return;
    const key = `${dateKey}:${clubsKey}`;
    if (hasServerSnapshot && retryCount === 0) {
      setAvailabilityState({ key, map: initialAvailability });
      setAvailabilityErrorKey(null);
      return;
    }
    let cancelled = false;
    setAvailabilityErrorKey(null);
    fetchAvailabilityMap(clubs, dateKey)
      .then((map) => {
        if (cancelled) return;
        setAvailabilityState({ key, map });
      })
      .catch(() => {
        if (cancelled) return;
        setAvailabilityErrorKey(key);
      });
    return () => {
      cancelled = true;
    };
  }, [clubs, clubsKey, dateKey, hasServerSnapshot, initialAvailability, retryCount, todayKey]);

  const availabilityMap =
    availabilityState?.key === currentAvailabilityKey ? availabilityState.map : null;
  const isAvailabilityLoading =
    clubs.length > 0 && availabilityMap === null && availabilityErrorKey !== currentAvailabilityKey;
  const hasAvailabilityError =
    clubs.length > 0 && availabilityErrorKey === currentAvailabilityKey && availabilityMap === null;

  const cities = useMemo(
    () => Array.from(new Set(clubs.map((club) => club.cityName).filter(Boolean))),
    [clubs],
  );

  const visibleClubs = useMemo(() => {
    return clubs.filter((club) => {
      if (city !== "all" && club.cityName !== city) return false;
      if (quickFilter === "all") return true;
      const availability = availabilityMap?.[club.id];
      if (!availability) return true;
      const open = openSlots(availability);
      if (quickFilter === "available") return open.length > 0;
      if (quickFilter === "evening") return open.some((slot) => slot.hour >= 18);
      if (quickFilter === "discount") return open.some((slot) => slot.discounted);
      return true;
    });
  }, [availabilityMap, city, clubs, quickFilter]);

  const isFiltered = city !== "all" || quickFilter !== "all" || dateKey !== todayKey;
  let resultsTitle = "محبوب‌ترین زمین‌ها و سانس‌های خالی امشب";
  if (city !== "all") {
    resultsTitle = `نتایج جستجو در ${city}`;
  } else if (dateKey !== todayKey) {
    const tile = formatDayTile(dateKey);
    resultsTitle = `سانس‌های خالی ${tile.weekday} ${tile.day} ${tile.month}`;
  }

  const modalClub = modal ? clubs.find((club) => club.id === modal.clubId) ?? null : null;
  const modalFallback =
    modal && modalClub && availabilityMap && modal.dateKey === dateKey
      ? availabilityMap[modalClub.id]
      : undefined;

  function resetFilters() {
    setCity("all");
    setQuickFilter("all");
    setDateKey(todayKey);
  }

  function handleHeroSubmit() {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    resultsRef.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
  }

  function retryAvailability() {
    setAvailabilityErrorKey(null);
    setRetryCount((count) => count + 1);
  }

  function openClubModal(club: FeaturedClub, options?: { initialTime?: string; dateKey?: string }) {
    setModal({
      clubId: club.id,
      dateKey: options?.dateKey ?? dateKey,
      initialTime: options?.initialTime,
    });
  }

  const showHomeError = Boolean(homeError) && clubs.length === 0 && !isHomeLoading;
  const showHomeSkeleton = isHomeLoading && clubs.length === 0;

  return (
    <div className="fx-home">
      <HeroSearch
        cities={cities}
        city={city}
        dateKey={dateKey}
        onCityChange={setCity}
        onDateChange={(nextDate) => {
          setDateKey(nextDate);
          setAvailabilityErrorKey(null);
        }}
        onSubmit={handleHeroSubmit}
      />

      <section className="fx-clubs" ref={resultsRef} aria-labelledby="fx-clubs-title">
        <div className="fx-clubs-head">
          <div>
            <h2 id="fx-clubs-title" className="fx-section-title">
              {resultsTitle}
            </h2>
            {isFiltered ? (
              <button type="button" className="fx-reset-link" onClick={resetFilters}>
                حذف فیلترها
              </button>
            ) : null}
          </div>
          <QuickFilters value={quickFilter} onChange={setQuickFilter} />
        </div>

        {showHomeError ? (
          <div className="fx-state" role="alert">
            <p>اطلاعات صفحه اصلی در دسترس نیست. کمی بعد دوباره تلاش کنید.</p>
            <button type="button" className="fx-state-action" onClick={() => void retryHome()}>
              تلاش دوباره
            </button>
          </div>
        ) : showHomeSkeleton ? (
          <div className="fx-club-grid" aria-busy="true" aria-label="در حال دریافت باشگاه‌ها">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="fx-club-card fx-club-skeleton">
                <span className="fx-skeleton fx-skeleton-pill" />
                <span className="fx-skeleton fx-skeleton-title" />
                <span className="fx-skeleton fx-skeleton-line" />
                <div className="fx-skeleton-chips">
                  <span className="fx-skeleton fx-skeleton-chip" />
                  <span className="fx-skeleton fx-skeleton-chip" />
                  <span className="fx-skeleton fx-skeleton-chip" />
                </div>
                <span className="fx-skeleton fx-skeleton-footer" />
              </div>
            ))}
          </div>
        ) : hasAvailabilityError && city === "all" && quickFilter === "all" ? (
          <div className="fx-state" role="alert">
            <p>دریافت سانس‌های خالی ناموفق بود.</p>
            <button type="button" className="fx-state-action" onClick={retryAvailability}>
              تلاش دوباره
            </button>
          </div>
        ) : visibleClubs.length === 0 && !isAvailabilityLoading ? (
          <div className="fx-state">
            <p>
              {city !== "all"
                ? `برای این فیلترها در ${city} سانسی پیدا نشد.`
                : "برای این فیلترها سانسی پیدا نشد."}
            </p>
            <button type="button" className="fx-state-action" onClick={resetFilters}>
              نمایش همه زمین‌ها
            </button>
          </div>
        ) : (
          <div className="fx-club-grid">
            {visibleClubs.map((club) => (
              <ClubCard
                key={club.id}
                club={club}
                availability={availabilityMap?.[club.id]}
                dateKey={dateKey}
                isToday={dateKey === todayKey}
                isLoading={isAvailabilityLoading || availabilityMap === null}
                onOpen={(options) => openClubModal(club, options)}
              />
            ))}
          </div>
        )}

        {hasAvailabilityError && (city !== "all" || quickFilter !== "all") ? (
          <div className="fx-inline-warning" role="alert">
            <span>دریافت سانس‌های خالی ناموفق بود.</span>
            <button type="button" className="fx-reset-link" onClick={retryAvailability}>
              تلاش دوباره
            </button>
          </div>
        ) : null}
      </section>

      <ServicesSection />

      {modal && modalClub ? (
        <SlotSelectionModal
          club={modalClub}
          dateKey={modal.dateKey}
          initialTime={modal.initialTime}
          fallback={modalFallback}
          onClose={() => setModal(null)}
        />
      ) : null}
    </div>
  );
}

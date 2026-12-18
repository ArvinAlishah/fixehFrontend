"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { addDaysToKey, formatDayTile } from "@/lib/format";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import type { OpenMatch } from "@/lib/matches";
import type { FeaturedClub, HomeData } from "@/lib/types";
import {
  fetchAvailabilityMap,
  openSlots,
  type ClubAvailability,
} from "./availability";
import { ClubCard } from "./club-card";
import { FeaturedCourtsRail, OpenGamesRail } from "./discovery-rails";
import { HeroSearch, type HeroSearchSuggestion } from "./hero-search";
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

function normalizeSearchText(value: string) {
  return value
    .toLocaleLowerCase("fa")
    .replace(/[ي]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/\s+/g, " ")
    .trim();
}

export function HomeExperience({ initialHome, initialAvailability, todayKey }: HomeExperienceProps) {
  const { data: openMatches, error: openMatchesError, isLoading: openMatchesLoading } = useSWR<OpenMatch[]>(proxyPath("home/open-matches"), apiFetcher, { revalidateOnFocus: false });
  const [city, setCity] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [dateKey, setDateKey] = useState(todayKey);
  const [quickFilter, setQuickFilter] = useState<QuickFilterValue>("all");
  const [priceSort, setPriceSort] = useState<"default" | "cheapest" | "expensive">("default");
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
  const clubsRailRef = useRef<HTMLDivElement>(null);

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

  const searchSuggestions = useMemo<HeroSearchSuggestion[]>(() => {
    const normalizedQuery = normalizeSearchText(searchQuery);
    if (normalizedQuery.length < 2) return [];

    const matches: HeroSearchSuggestion[] = [];
    for (const court of homeData?.courts ?? []) {
      const courtText = normalizeSearchText(
        [court.name, court.clubName, court.cityName, ...court.features].join(" "),
      );
      if (courtText.includes(normalizedQuery)) {
        matches.push({
          id: `court-${court.id}`,
          kind: "court",
          title: court.name,
          detail: `${court.clubName}، ${court.cityName}`,
          query: court.name,
          cityName: court.cityName,
        });
      }
    }

    for (const club of clubs) {
      const clubText = normalizeSearchText([club.name, club.cityName, ...club.tags].join(" "));
      if (clubText.includes(normalizedQuery)) {
        matches.push({
          id: `club-${club.id}`,
          kind: "club",
          title: club.name,
          detail: `باشگاه پدل در ${club.cityName}`,
          query: club.name,
          cityName: club.cityName,
        });
      }
    }

    for (const cityName of cities) {
      if (normalizeSearchText(cityName).includes(normalizedQuery)) {
        matches.push({
          id: `city-${cityName}`,
          kind: "city",
          title: cityName,
          detail: "نمایش باشگاه‌های این شهر",
          query: cityName,
          cityName,
        });
      }
    }

    const unique = new Map<string, HeroSearchSuggestion>();
    for (const match of matches) {
      const key = `${match.kind}:${normalizeSearchText(match.title)}:${match.cityName ?? ""}`;
      if (!unique.has(key)) unique.set(key, match);
    }
    return Array.from(unique.values()).slice(0, 6);
  }, [clubs, cities, homeData, searchQuery]);

  const courtCount = homeData?.courts.length ?? 0;

  const visibleClubs = useMemo(() => {
    const normalizedQuery = normalizeSearchText(searchQuery);
    const matchingCourtClubIds = new Set(
      normalizedQuery
        ? (homeData?.courts ?? [])
            .filter((court) =>
              normalizeSearchText([court.name, court.clubName, court.cityName, ...court.features].join(" "))
                .includes(normalizedQuery),
            )
            .map((court) => court.clubId)
        : [],
    );

    const filtered = clubs.filter((club) => {
      if (city !== "all" && club.cityName !== city) return false;
      if (normalizedQuery) {
        const clubText = normalizeSearchText([
          club.name,
          club.cityName,
          availabilityMap?.[club.id]?.area ?? "",
          ...club.tags,
        ].join(" "));
        if (!clubText.includes(normalizedQuery) && !matchingCourtClubIds.has(club.id)) return false;
      }
      if (quickFilter === "all") return true;
      const availability = availabilityMap?.[club.id];
      if (!availability) return true;
      const open = openSlots(availability);
      if (quickFilter === "available") return open.length > 0;
      if (quickFilter === "evening") return open.some((slot) => slot.hour >= 18);
      if (quickFilter === "discount") return open.some((slot) => slot.discounted);
      return true;
    });

    if (priceSort === "default") return filtered;

    return [...filtered].sort((a, b) => {
      // باشگاه بدون قیمت ثبت‌شده همیشه بعد از باشگاه‌های دارای قیمت می‌آید.
      if (a.minHourlyRate === null) return b.minHourlyRate === null ? 0 : 1;
      if (b.minHourlyRate === null) return -1;
      return priceSort === "cheapest"
        ? a.minHourlyRate - b.minHourlyRate
        : b.minHourlyRate - a.minHourlyRate;
    });
  }, [availabilityMap, city, clubs, homeData, priceSort, quickFilter, searchQuery]);

  const isFiltered = searchQuery.trim() !== "" || city !== "all" || quickFilter !== "all" || priceSort !== "default" || dateKey !== todayKey;
  let resultsTitle = "باشگاه‌های پدل برای رزرو";
  if (searchQuery.trim()) {
    resultsTitle = `نتایج جستجو برای «${searchQuery.trim()}»`;
  } else if (city !== "all") {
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

  function moveClubsRail(direction: -1 | 1) {
    const rail = clubsRailRef.current;
    if (!rail) return;
    rail.scrollBy({
      left: direction * Math.max(rail.clientWidth * 0.78, 280),
      behavior: "auto",
    });
  }

  function resetFilters() {
    setSearchQuery("");
    setCity("all");
    setQuickFilter("all");
    setPriceSort("default");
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
        searchQuery={searchQuery}
        priceSort={priceSort}
        onPriceSortChange={setPriceSort}
        clubCount={clubs.length}
        courtCount={courtCount}
        suggestions={searchSuggestions}
        onCityChange={setCity}
        onSearchQueryChange={setSearchQuery}
        onSuggestionSelect={(suggestion) => {
          if (suggestion.kind === "city") {
            setCity(suggestion.cityName ?? suggestion.query);
            setSearchQuery("");
          } else {
            setSearchQuery(suggestion.query);
            if (suggestion.cityName) setCity(suggestion.cityName);
          }
          handleHeroSubmit();
        }}
        onDateChange={(nextDate) => {
          setDateKey(nextDate);
          setAvailabilityErrorKey(null);
        }}
        onSubmit={handleHeroSubmit}
      />

      {cities.length > 0 ? (
        <nav className="fx-city-discovery" aria-label="جست‌وجو بر اساس شهر">
          <span className="fx-city-discovery-label">باشگاه‌ها در</span>
          <div className="fx-city-shortcuts">
            {cities.slice(0, 6).map((cityName) => (
              <button
                key={cityName}
                type="button"
                className="fx-city-chip"
                aria-pressed={city === cityName}
                onClick={() => {
                  setCity(cityName);
                  handleHeroSubmit();
                }}
              >
                {cityName}
              </button>
            ))}
          </div>
        </nav>
      ) : null}

      <div className="fx-home-discovery">
        <FeaturedCourtsRail courts={homeData?.courts ?? []} />
        <OpenGamesRail matches={(openMatches ?? []).filter((match) => match.freeSpots > 0)} isLoading={openMatchesLoading} hasError={Boolean(openMatchesError)} />
      </div>

      <section className="fx-clubs" ref={resultsRef} aria-labelledby="fx-clubs-title">
        <div className="fx-clubs-head">
          <div className="fx-results-copy">
            <h2 id="fx-clubs-title" className="fx-section-title">
              {resultsTitle}
            </h2>
            <p className="fx-results-count" aria-live="polite" aria-atomic="true">
              {new Intl.NumberFormat("fa-IR").format(visibleClubs.length)} باشگاه
              {isFiltered ? " مطابق فیلترهای انتخابی" : " برای بررسی و رزرو"}
            </p>
          </div>
          <div className="fx-clubs-head-actions">
            {isFiltered ? (
              <button type="button" className="fx-reset-link" onClick={resetFilters}>
                حذف فیلترها
              </button>
            ) : null}
            {visibleClubs.length > 1 && !showHomeSkeleton && !showHomeError ? (
              <div className="fx-rail-controls" aria-label="کنترل اسلایدر باشگاه‌ها">
                <button type="button" className="fx-rail-arrow" aria-label="باشگاه‌های قبلی" onClick={() => moveClubsRail(1)}>‹</button>
                <button type="button" className="fx-rail-arrow" aria-label="باشگاه‌های بعدی" onClick={() => moveClubsRail(-1)}>›</button>
              </div>
            ) : null}
          </div>
        </div>
        <QuickFilters value={quickFilter} onChange={setQuickFilter} />

        {showHomeError ? (
          <div className="fx-state" role="alert">
            <p>اطلاعات صفحه اصلی در دسترس نیست. کمی بعد دوباره تلاش کنید.</p>
            <button type="button" className="fx-state-action" onClick={() => void retryHome()}>
              تلاش دوباره
            </button>
          </div>
        ) : showHomeSkeleton ? (
          <div className="fx-rail-track fx-club-rail-track" role="region" aria-busy="true" aria-label="در حال دریافت باشگاه‌ها">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="fx-rail-item fx-club-rail-item">
                <div className="fx-club-card fx-club-skeleton">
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
              </div>
            ))}
          </div>
        ) : hasAvailabilityError && city === "all" && quickFilter === "all" && searchQuery.trim() === "" ? (
          <div className="fx-state" role="alert">
            <p>دریافت سانس‌های خالی ناموفق بود.</p>
            <button type="button" className="fx-state-action" onClick={retryAvailability}>
              تلاش دوباره
            </button>
          </div>
        ) : visibleClubs.length === 0 && !isAvailabilityLoading ? (
          <div className="fx-state" role="status">
            <p className="fx-state-title">نتیجه‌ای برای این جست‌وجو پیدا نشد.</p>
            <p className="fx-state-description">
              نام باشگاه را کوتاه‌تر بنویس، شهر دیگری را انتخاب کن یا فیلترها را بردار.
            </p>
            <div className="fx-empty-actions">
              <button type="button" className="fx-state-action" onClick={resetFilters}>
                نمایش همه باشگاه‌ها
              </button>
              {cities.filter((name) => name !== city).slice(0, 3).map((name) => (
                <button
                  key={name}
                  type="button"
                  className="fx-empty-city-action"
                  onClick={() => {
                    setSearchQuery("");
                    setQuickFilter("all");
                    setCity(name);
                    handleHeroSubmit();
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div ref={clubsRailRef} className="fx-rail-track fx-club-rail-track" role="region" aria-label="باشگاه‌های پدل برای رزرو" tabIndex={0}>
            {visibleClubs.map((club) => (
              <div className="fx-rail-item fx-club-rail-item" key={club.id}>
                <ClubCard
                  club={club}
                  availability={availabilityMap?.[club.id]}
                  dateKey={dateKey}
                  isToday={dateKey === todayKey}
                  isLoading={isAvailabilityLoading || availabilityMap === null}
                  onOpen={(options) => openClubModal(club, options)}
                />
              </div>
            ))}
          </div>
        )}

        {hasAvailabilityError && (city !== "all" || quickFilter !== "all" || searchQuery.trim() !== "") ? (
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

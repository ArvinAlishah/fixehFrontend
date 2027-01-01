"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import type { City, HomeData, Sport } from "@/lib/types";
import { fetchAvailabilityMap, openSlots, type ClubAvailability } from "./availability";
import { ClubCard } from "./club-card";
import { HeroSearch } from "./hero-search";
import { NextBookingPill } from "./next-booking-pill";

type HomeExperienceProps = {
  initialHome: HomeData | null;
  initialSports: Sport[] | null;
  initialAvailability: Record<number, ClubAvailability>;
  todayKey: string;
  isSignedIn: boolean;
};

export function HomeExperience({
  initialHome,
  initialSports,
  initialAvailability,
  todayKey,
  isSignedIn,
}: HomeExperienceProps) {
  const resultsRef = useRef<HTMLElement>(null);
  const [cityId, setCityId] = useState<number | null>(null);
  const [dateKey, setDateKey] = useState(todayKey);
  const [timeFilter, setTimeFilter] = useState("all");
  const [sportId, setSportId] = useState<number | null>(initialSports?.[0]?.id ?? null);
  const [availabilityState, setAvailabilityState] = useState<{ key: string; map: Record<number, ClubAvailability> } | null>(null);
  const [availabilityErrorKey, setAvailabilityErrorKey] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const initialSportId = initialSports?.[0]?.id ?? null;
  const initialHomeKey = initialSportId ? proxyPath(`home?count=12&sportId=${initialSportId}`) : null;

  const citiesQuery = useSWR<City[]>(proxyPath("locations/cities"), apiFetcher, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });
  const cities = citiesQuery.data ?? [];

  const sportsKey = proxyPath(cityId ? `sports?cityId=${cityId}` : "sports");
  const sportsQuery = useSWR<Sport[]>(sportsKey, apiFetcher, {
    fallbackData: cityId === null && initialSports ? initialSports : undefined,
    revalidateIfStale: false,
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });
  const sports = sportsQuery.data ?? [];
  const sportsLoading = sportsQuery.isLoading && !sportsQuery.data;
  const sportsError = Boolean(sportsQuery.error) && sports.length === 0;

  useEffect(() => {
    if (sports.length === 0) return;
    if (sportId === null || !sports.some((item) => item.id === sportId)) {
      setSportId(sports[0]!.id);
    }
  }, [sportId, sports]);

  const homeQueryString = sportId
    ? `home?count=12&sportId=${sportId}${cityId ? `&cityId=${cityId}` : ""}`
    : null;
  const homeKey = homeQueryString ? proxyPath(homeQueryString) : null;
  const homeQuery = useSWR<HomeData>(homeKey, apiFetcher, {
    fallbackData: homeKey && homeKey === initialHomeKey && initialHome ? initialHome : undefined,
    revalidateIfStale: false,
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });

  const clubs = useMemo(() => homeQuery.data?.clubs ?? [], [homeQuery.data]);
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

  const visibleClubs = useMemo(
    () =>
      clubs.filter((club) => {
        const availability = availabilityMap?.[club.id];
        if (timeFilter === "all" || !availability) return true;
        return openSlots(availability).some(
          (slot) => slot.timeLabel.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))) === timeFilter,
        );
      }),
    [availabilityMap, clubs, timeFilter],
  );

  const selectedCityName =
    cityId === null ? "" : cities.find((item) => item.id === cityId)?.name ?? clubs[0]?.cityName ?? "";
  const resultsTitle = selectedCityName ? `در دسترس در ${selectedCityName}` : "در دسترس در همه شهرها";
  const activeSport = sports.find((item) => item.id === sportId) ?? sports[0] ?? null;

  function retryAvailability() {
    setAvailabilityErrorKey(null);
    setRetryCount((count) => count + 1);
  }

  function resetFilters() {
    setCityId(null);
    setTimeFilter("all");
    setAvailabilityErrorKey(null);
  }

  function handleHeroSubmit() {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" }));
  }

  const showHomeError = Boolean(homeQuery.error) && clubs.length === 0 && !homeQuery.isLoading;
  const showHomeSkeleton =
    !sportsError && !sportsLoading && sports.length > 0 && (homeQuery.isLoading || sportId === null) && clubs.length === 0;

  return (
    <div className="fx-home">
      <HeroSearch
        sports={sports}
        sportsLoading={sportsLoading}
        sportsError={sportsError}
        onRetrySports={() => void sportsQuery.mutate()}
        cities={cities}
        citiesLoading={citiesQuery.isLoading && cities.length === 0}
        citiesError={Boolean(citiesQuery.error) && cities.length === 0}
        onRetryCities={() => void citiesQuery.mutate()}
        cityId={cityId}
        dateKey={dateKey}
        todayKey={todayKey}
        timeFilter={timeFilter}
        sportId={sportId}
        onCityChange={(nextCityId) => {
          setCityId(nextCityId);
          setAvailabilityErrorKey(null);
        }}
        onDateChange={(nextDate) => {
          setDateKey(nextDate);
          setAvailabilityErrorKey(null);
        }}
        onTimeChange={setTimeFilter}
        onSportChange={(nextSportId) => {
          setSportId(nextSportId);
          setAvailabilityErrorKey(null);
        }}
        onSubmit={handleHeroSubmit}
      />

      <NextBookingPill isSignedIn={isSignedIn} />

      <section id="fx-venues" className="fx-clubs" ref={resultsRef} aria-labelledby="fx-clubs-title">
        <div className="fx-rail-head">
          <h2 id="fx-clubs-title" className="fx-rail-title">{resultsTitle}</h2>
        </div>
        {sportsError ? (
          <div className="fx-state" role="alert">
            <p>دریافت رشته‌های ورزشی ناموفق بود. اتصال را بررسی کن و دوباره تلاش کن.</p>
            <button type="button" className="fx-state-action" onClick={() => void sportsQuery.mutate()}>تلاش مجدد</button>
          </div>
        ) : sportsLoading ? (
          <div className="fx-club-grid" aria-busy="true" aria-label="در حال بارگذاری رشته‌های ورزشی">
            {[0, 1, 2].map((item) => (
              <div className="fx-club-skeleton" key={item} aria-hidden="true">
                <span className="fx-club-skeleton-media" />
                <span className="fx-club-skeleton-line fx-club-skeleton-line-title" />
                <span className="fx-club-skeleton-line fx-club-skeleton-line-meta" />
              </div>
            ))}
          </div>
        ) : sports.length === 0 ? (
          <div className="fx-state" role="status">
            <p>هنوز رشته ورزشی فعالی در فیکسه ثبت نشده است.</p>
            <button type="button" className="fx-state-action" onClick={() => void sportsQuery.mutate()}>تلاش مجدد</button>
          </div>
        ) : (
          <>
            {hasAvailabilityError ? (
              <div className="fx-inline-warning" role="alert">
                <span>دریافت سانس‌های خالی ناموفق بود.</span>
                <button type="button" className="fx-reset-link" onClick={retryAvailability}>تلاش مجدد</button>
              </div>
            ) : null}
            {showHomeError ? (
              <div className="fx-state" role="alert">
                <p>اتصال به سرور برقرار نشد. لطفاً کمی بعد دوباره تلاش کن.</p>
                <button type="button" className="fx-state-action" onClick={() => void homeQuery.mutate()}>تلاش مجدد</button>
              </div>
            ) : showHomeSkeleton || (isAvailabilityLoading && visibleClubs.length === 0 && !hasAvailabilityError) ? (
              <div className="fx-club-grid" aria-busy="true" aria-label="در حال بارگذاری باشگاه‌ها">
                {[0, 1, 2].map((item) => (
                  <div className="fx-club-skeleton" key={item} aria-hidden="true">
                    <span className="fx-club-skeleton-media" />
                    <span className="fx-club-skeleton-line fx-club-skeleton-line-title" />
                    <span className="fx-club-skeleton-line fx-club-skeleton-line-meta" />
                    <span className="fx-club-skeleton-foot">
                      <span className="fx-club-skeleton-pill" />
                      <span className="fx-club-skeleton-price" />
                    </span>
                  </div>
                ))}
              </div>
            ) : visibleClubs.length === 0 ? (
              <div className="fx-state" role="status">
                <p>
                  {activeSport
                    ? `باشگاهی برای ${activeSport.name} با این فیلترها پیدا نشد. شهر یا ساعت دیگری را امتحان کن.`
                    : "باشگاهی با این فیلترها پیدا نشد. شهر یا ساعت دیگری را امتحان کن."}
                </p>
                <button type="button" className="fx-state-action" onClick={resetFilters}>نمایش همه زمین‌ها</button>
              </div>
            ) : (
              <div className="fx-club-grid">
                {visibleClubs.map((club) => (
                  <div className="fx-club-grid-item" key={club.id}>
                    <ClubCard
                      club={club}
                      availability={availabilityMap?.[club.id]}
                      dateKey={dateKey}
                      isLoading={isAvailabilityLoading || availabilityMap === null}
                      preferredTime={timeFilter}
                      sportId={activeSport?.id ?? null}
                      sportName={activeSport?.name ?? null}
                    />
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

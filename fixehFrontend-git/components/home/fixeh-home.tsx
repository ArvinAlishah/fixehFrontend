"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { toPersianDigits } from "@/lib/jalali";
import type { HomeData } from "@/lib/types";
import { buildFixehHomeData, type FixehHomeBootstrap } from "./fixeh-home-data";
import type { FixehHomeData, HomeSportKey } from "./fixeh-home-types";
import { FixehHomeSearch, type HomeSearchDraft } from "./fixeh-home-search";
import { FixehHomeSections } from "./fixeh-home-sections";

type Props = {
  initialData: FixehHomeData;
  bootstrap: FixehHomeBootstrap;
  todayKey: string;
};

export function FixehHome({ initialData, bootstrap, todayKey }: Props) {
  const router = useRouter();
  const [activeSport, setActiveSport] = useState<HomeSportKey>(initialData.sportTabs[0]?.key ?? "all");
  const [draft, setDraft] = useState<HomeSearchDraft>({
    cityId: "all",
    dateKey: todayKey,
    time: "all",
  });
  const [applied, setApplied] = useState<HomeSearchDraft>({
    cityId: "all",
    dateKey: todayKey,
    time: "all",
  });

  const effectiveSport = useMemo(() => {
    const tabs = initialData.sportTabs;
    if (tabs.length === 0) return "all";
    return tabs.some((tab) => tab.key === activeSport) ? activeSport : tabs[0].key;
  }, [initialData.sportTabs, activeSport]);

  const activeTabMeta = initialData.sportTabs.find((tab) => tab.key === effectiveSport) ?? null;
  const appliedCityMeta = initialData.cities.find((city) => city.id === applied.cityId) ?? null;
  const query = new URLSearchParams({ count: "12" });
  if (activeTabMeta?.sportId) query.set("sportId", String(activeTabMeta.sportId));
  if (appliedCityMeta?.backendId) query.set("cityId", String(appliedCityMeta.backendId));

  const {
    data: liveHome,
    error: liveError,
    isLoading: liveLoading,
    mutate,
  } = useSWR<HomeData>(proxyPath(`home?${query.toString()}`), apiFetcher, {
    fallbackData: bootstrap.home ?? undefined,
    shouldRetryOnError: false,
    revalidateOnFocus: false,
    keepPreviousData: true,
  });

  const data = useMemo(
    () =>
      buildFixehHomeData({
        home: liveHome ?? bootstrap.home,
        sports: bootstrap.sports,
        cities: bootstrap.cities,
        tournaments: bootstrap.tournaments,
        todayKey,
      }),
    [liveHome, bootstrap, todayKey],
  );

  const selectedCity = useMemo(
    () => data.cities.find((city) => city.id === applied.cityId) ?? null,
    [data.cities, applied.cityId],
  );

  const filteredCourts = useMemo(() => {
    const cityName = selectedCity?.name ?? null;
    const params = new URLSearchParams({ date: applied.dateKey });
    if (applied.time !== "all") params.set("time", applied.time);
    return data.courts
      .filter((court) => {
        if (effectiveSport !== "all" && court.sportKey !== effectiveSport) return false;
        if (cityName && court.cityName !== cityName) return false;
        return true;
      })
      .map((court) => ({ ...court, href: `/courts/${court.courtId}?${params.toString()}` }));
  }, [data.courts, effectiveSport, selectedCity, applied.dateKey, applied.time]);

  const filteredMatches = useMemo(() => {
    if (effectiveSport !== "padel" && effectiveSport !== "all") return [];
    const cityName = selectedCity?.name ?? null;
    const dateIsDefault = applied.dateKey === todayKey;
    return data.openMatches.filter((match) => {
      if (cityName && match.cityName && match.cityName !== cityName) return false;
      if (!dateIsDefault && match.dateKey && match.dateKey !== applied.dateKey) return false;
      if (applied.time !== "all" && match.time24 && match.time24 < applied.time) return false;
      return true;
    });
  }, [data.openMatches, effectiveSport, selectedCity, applied.dateKey, applied.time, todayKey]);

  const filteredClubs = useMemo(() => {
    const cityName = selectedCity?.name ?? null;
    if (!cityName) return data.clubs;
    return data.clubs.filter((club) => club.cityName === cityName);
  }, [data.clubs, selectedCity]);

  const isInitialError = !liveHome && (bootstrap.initialError || Boolean(liveError));
  const isStaleError = Boolean(liveError) && !isInitialError;
  const isLoading = liveLoading && !liveHome && !bootstrap.initialError;

  const statusMessage = `در ${toPersianDigits(filteredCourts.length)} زمین، ${toPersianDigits(filteredMatches.length)} بازی و ${toPersianDigits(filteredClubs.length)} باشگاه نمایش داده شد.`;

  const handleDraftChange = useCallback((patch: Partial<HomeSearchDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
  }, []);

  const handleSearch = useCallback(() => {
    setApplied({ ...draft });
    const target = document.getElementById("courts-section");
    if (!target) return;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "start" });
  }, [draft]);

  const clearFilters = useCallback(() => {
    const reset: HomeSearchDraft = { cityId: "all", dateKey: todayKey, time: "all" };
    setDraft(reset);
    setApplied(reset);
  }, [todayKey]);

  const showPadel = useCallback(() => {
    const padelTab = initialData.sportTabs.find((tab) => tab.key === "padel") ?? initialData.sportTabs[0];
    setActiveSport(padelTab?.key ?? "all");
    const reset: HomeSearchDraft = { cityId: "all", dateKey: todayKey, time: "all" };
    setDraft(reset);
    setApplied(reset);
  }, [initialData.sportTabs, todayKey]);

  const handleSportChange = useCallback((key: HomeSportKey) => {
    setActiveSport(key);
  }, []);

  const handleRetry = useCallback(() => {
    void mutate();
    router.refresh();
  }, [mutate, router]);

  return (
    <div className="fxh" dir="rtl">
      <main id="main" className="fxh-main">
        <FixehHomeSearch
          todayKey={todayKey}
          activeSport={effectiveSport}
          sportTabs={data.sportTabs}
          onSportChange={handleSportChange}
          cities={data.cities}
          draft={draft}
          onDraftChange={handleDraftChange}
          onSearch={handleSearch}
          statusMessage={statusMessage}
        />
        <FixehHomeSections
          activeSport={effectiveSport}
          filteredCourts={filteredCourts}
          filteredMatches={filteredMatches}
          filteredClubs={filteredClubs}
          tournaments={data.tournaments}
          availabilityDate={applied.dateKey}
          availabilityTime={applied.time}
          onClearFilters={clearFilters}
          onShowPadel={showPadel}
          isLoading={isLoading}
          isError={isStaleError}
          isInitialError={isInitialError}
          onRetry={handleRetry}
        />
      </main>
    </div>
  );
}

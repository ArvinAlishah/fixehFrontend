import type { Metadata } from "next";
import { FixehHome } from "@/components/home/fixeh-home";
import { buildFixehHomeData, type FixehHomeBootstrap } from "@/components/home/fixeh-home-data";
import { fetchPublicLive } from "@/lib/api";
import { tehranDateKey } from "@/lib/jalali";
import type { Paged, City, HomeData, Sport } from "@/lib/types";
import type { TournamentCard } from "@/lib/tournaments";

export const metadata: Metadata = {
  title: "فیکسه | رزرو آنلاین زمین پدل و تنیس",
  description: "رزرو آنلاین زمین پدل و تنیس، پیدا کردن باشگاه‌ها، بازی‌های آزاد و رزرو آنی در فیکسه.",
};

type FetchResult<T> = { data: T | null; ok: boolean };

async function safeLive<T>(path: string): Promise<FetchResult<T>> {
  try {
    return { data: await fetchPublicLive<T>(path), ok: true };
  } catch {
    return { data: null, ok: false };
  }
}

function tournamentItems(result: FetchResult<Paged<TournamentCard>>): TournamentCard[] | null {
  if (!result.ok || !result.data) return null;
  return Array.isArray(result.data.items) ? result.data.items : null;
}

export default async function HomePage() {
  const todayKey = tehranDateKey(new Date());
  const [homeResult, sportsResult, citiesResult, tournamentsResult] = await Promise.all([
    safeLive<HomeData>("home?count=12"),
    safeLive<Sport[]>("sports"),
    safeLive<City[]>("locations/cities"),
    safeLive<Paged<TournamentCard>>("tournaments?page=1&pageSize=6"),
  ]);

  const bootstrap: FixehHomeBootstrap = {
    home: homeResult.data,
    sports: sportsResult.data,
    cities: citiesResult.data,
    tournaments: tournamentItems(tournamentsResult),
    initialError: !homeResult.ok || homeResult.data === null,
  };
  const initialData = buildFixehHomeData({
    home: bootstrap.home,
    sports: bootstrap.sports,
    cities: bootstrap.cities,
    tournaments: bootstrap.tournaments,
    todayKey,
  });

  return (
    <FixehHome
      initialData={initialData}
      bootstrap={bootstrap}
      todayKey={todayKey}
    />
  );
}

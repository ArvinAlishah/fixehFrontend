import type { City, FeaturedClub, FeaturedCourt, HomeData, Sport } from "@/lib/types";
import type { TournamentCard } from "@/lib/tournaments";
import { addDaysToKey, parseApiDateTime, resolveMediaUrl, toDateKey } from "@/lib/format";
import { formatJalaliDate, toPersianDigits } from "@/lib/jalali";
import type {
  FixehHomeData,
  HomeCityOption,
  HomeClubCard,
  HomeCourtCard,
  HomeOpenMatchCard,
  HomeSportKey,
  HomeSportTab,
  HomeTournamentCard,
} from "./fixeh-home-types";

export type FixehHomeBootstrap = {
  home: HomeData | null;
  sports: Sport[] | null;
  cities: City[] | null;
  tournaments: TournamentCard[] | null;
  initialError: boolean;
};

const TEHRAN_TIME_24 = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Tehran",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const SKILL_LABELS: Record<string, string> = {
  "1": "مبتدی",
  "2": "سطح متوسط",
  "3": "متوسط رو به بالا",
  "4": "پیشرفته",
  "5": "حرفه‌ای",
  beginner: "مبتدی",
  intermediate: "سطح متوسط",
  upperintermediate: "متوسط رو به بالا",
  advanced: "پیشرفته",
  professional: "حرفه‌ای",
};

const TOURNAMENT_STATUS_LABELS: Record<number, string> = {
  1: "ثبت‌نام باز",
  2: "ظرفیت تکمیل",
  3: "ثبت‌نام بسته",
  4: "در حال برگزاری",
  5: "پایان‌یافته",
  6: "لغو شده",
};

export function formatTomanAmount(amount: number): string {
  const grouped = Math.round(amount)
    .toLocaleString("en-US")
    .replace(/,/g, "٬");
  return toPersianDigits(grouped);
}

export function formatTomanPerHour(amount: number): string {
  return `${formatTomanAmount(amount)} تومان / ساعت`;
}

export function formatClock24(time24: string): string {
  return toPersianDigits(time24);
}

export function formatRatingLabel(rating: number): string {
  if (!Number.isFinite(rating) || rating <= 0) return "جدید";
  return toPersianDigits(rating.toFixed(1));
}

export function sportKeyForName(name: string | null | undefined): HomeSportKey {
  const normalized = (name ?? "").toLowerCase();
  if (normalized.includes("پدل") || normalized.includes("padel")) return "padel";
  if (normalized.includes("تنیس") || normalized.includes("tennis")) return "tennis";
  return "other";
}

function canonicalKeyForSport(
  sportId: number | null | undefined,
  sportName: string | null | undefined,
): HomeSportKey {
  const canonical = sportKeyForName(sportName);
  if (canonical !== "other") return canonical;
  if (sportId != null && Number.isFinite(sportId)) return `sport-id-${sportId}`;
  return "other";
}

function sportKeyForSport(sport: Sport): HomeSportKey {
  return canonicalKeyForSport(sport.id, sport.name || sport.slug);
}

function skillLabel(minLevel: unknown, maxLevel: unknown): string {
  const candidate = maxLevel ?? minLevel;
  if (candidate == null) return "بدون محدودیت سطح";
  return SKILL_LABELS[String(candidate).toLowerCase()] ?? "بدون محدودیت سطح";
}

function mapCourt(court: FeaturedCourt): HomeCourtCard {
  return {
    id: `court-${court.id}`,
    courtId: court.id,
    clubId: court.clubId,
    sportKey: canonicalKeyForSport(court.sportId, court.sportName),
    sportId: Number.isFinite(court.sportId) ? court.sportId : null,
    sportName: court.sportName,
    name: court.name,
    clubName: court.clubName,
    clubHref: `/clubs/${court.clubId}`,
    cityName: court.cityName,
    isIndoor: court.isIndoor,
    rating: court.averageRating,
    pricePerHour: court.hourlyRate,
    features: Array.isArray(court.features) ? court.features.filter(Boolean) : [],
    href: `/courts/${court.id}`,
    imageUrl: resolveMediaUrl(court.imageUrl),
  };
}

function mapClub(club: FeaturedClub): HomeClubCard {
  const tags = Array.isArray(club.tags) ? club.tags.filter(Boolean) : [];
  return {
    id: `club-${club.id}`,
    name: club.name,
    cityName: club.cityName,
    amenity: tags[0] ?? "",
    href: `/clubs/${club.id}`,
    imageUrl: resolveMediaUrl(club.coverImageUrl),
  };
}

function mapOpenMatch(match: NonNullable<HomeData["openMatches"]>[number], todayKey: string): HomeOpenMatchCard {
  const start = match.startAt ? parseApiDateTime(match.startAt) : null;
  const validStart = start && !Number.isNaN(start.getTime()) ? start : null;
  const dateKey = validStart ? toDateKey(validStart) : null;
  const tomorrowKey = addDaysToKey(todayKey, 1);
  const dayOffset = dateKey === todayKey ? 0 : dateKey === tomorrowKey ? 1 : null;
  const dayLabel =
    dayOffset === 0
      ? "امروز"
      : dayOffset === 1
        ? "فردا"
        : dateKey
          ? formatJalaliDate(dateKey, { withYear: false })
          : "به‌زودی";
  const time24 = validStart ? TEHRAN_TIME_24.format(validStart) : null;
  const capacity = Math.max(1, match.capacity);
  const filled = Math.max(0, Math.min(capacity, match.acceptedCount));
  const remaining = Math.max(0, match.freeSpots ?? capacity - filled);
  const creatorInitial = (match.creatorName ?? "").trim().charAt(0);
  return {
    id: `match-${match.id}`,
    dayOffset,
    dayLabel,
    dateKey,
    time24,
    clubName: match.clubName ?? "",
    cityName: match.cityName ?? "",
    levelLabel: skillLabel(match.minSkillLevel, match.maxSkillLevel),
    sharePerPlayer: match.pricePerPlayer ?? 0,
    filled,
    capacity,
    remaining,
    playerInitials: creatorInitial ? [creatorInitial] : [],
    href: `/matches/${match.id}`,
  };
}

function buildSportTabs(sports: Sport[] | null, home: HomeData | null): HomeSportTab[] {
  const list = (sports ?? []).filter((sport) => Number.isFinite(sport.id));
  const courts = home?.courts ?? [];

  if (list.length > 0) {
    const seen = new Set<string>();
    const tabs: HomeSportTab[] = [];
    for (const sport of list) {
      let key = sportKeyForSport(sport);
      if (seen.has(key)) key = `sport-${sport.id}`;
      seen.add(key);
      const courtCount = courts.filter((court) =>
        canonicalKeyForSport(court.sportId, court.sportName) === canonicalKeyForSport(sport.id, sport.name || sport.slug),
      ).length;
      const count = sport.courtsCount ?? courtCount;
      tabs.push({
        key,
        label: sport.name,
        count: Math.max(0, count),
        sportId: sport.id,
        iconUrl: resolveMediaUrl(sport.iconUrl),
      });
    }
    return tabs;
  }

  const courtKeys = new Map<string, number>();
  courts.forEach((court) => {
    const key = canonicalKeyForSport(court.sportId, court.sportName);
    if (!key) return;
    courtKeys.set(key, (courtKeys.get(key) ?? 0) + 1);
  });
  return Array.from(courtKeys.entries()).map(([key, count]) => ({
    key,
    label: key === "padel" ? "پدل" : key === "tennis" ? "تنیس" : key.replace(/^sport-id-/, "ورزش "),
    count,
    sportId: null,
    iconUrl: null,
  }));
}

function mapTournament(
  tournament: TournamentCard,
  fallbackCityName: string,
): HomeTournamentCard {
  const start = tournament.startDate ? parseApiDateTime(tournament.startDate) : null;
  const validStart = start && !Number.isNaN(start.getTime()) ? start : null;
  return {
    id: `tournament-${tournament.id}`,
    title: tournament.title,
    clubName: tournament.clubName ?? "",
    cityName: fallbackCityName,
    startLabel: validStart ? formatJalaliDate(toDateKey(validStart), { withYear: false }) : "به‌زودی",
    entryFee: tournament.entryFee ?? 0,
    statusLabel: TOURNAMENT_STATUS_LABELS[tournament.status] ?? "",
    href: `/tournaments/${tournament.id}`,
    imageUrl: resolveMediaUrl(tournament.bannerUrl),
  };
}

export function buildFixehHomeData({
  home,
  sports,
  cities,
  tournaments,
  todayKey,
}: Omit<FixehHomeBootstrap, "initialError"> & { todayKey: string }): FixehHomeData {
  const courts = (home?.courts ?? []).map(mapCourt);
  const clubs = (home?.clubs ?? []).map(mapClub);
  const openMatches = (home?.openMatches ?? []).map((match) => mapOpenMatch(match, todayKey));
  const cityOptions: HomeCityOption[] = (cities ?? []).map((city) => ({
    id: String(city.id),
    name: city.name,
    backendId: city.id,
  }));
  const clubCityById = new Map<number, string>();
  (home?.clubs ?? []).forEach((club) => clubCityById.set(club.id, club.cityName));
  const tournamentCards = (tournaments ?? []).map((tournament) =>
    mapTournament(tournament, clubCityById.get(tournament.clubId) ?? ""),
  );

  return {
    courts,
    openMatches,
    clubs,
    cities: cityOptions,
    sportTabs: buildSportTabs(sports, home),
    tournaments: tournamentCards,
  };
}

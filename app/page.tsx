import type { Metadata } from "next";
import {
  aggregateAvailability,
  type ClubAvailability,
} from "@/components/home/availability";
import { HomeExperience } from "@/components/home/home-experience";
import { fetchPublic } from "@/lib/api";
import { toDateKey } from "@/lib/format";
import type { ClubDetail, HomeData, Slot } from "@/lib/types";

export const metadata: Metadata = {
  title: "رزرو زمین پدل | فیکسه",
  description: "زمین پدل، سانس خالی و هم‌بازی هم‌سطح را سریع در فیکسه پیدا کن و رزرو کن.",
};

async function loadAvailability(
  clubs: HomeData["clubs"],
  dateKey: string,
): Promise<Record<number, ClubAvailability>> {
  const entries = await Promise.all(
    clubs.map(async (club) => {
      try {
        const detail = await fetchPublic<ClubDetail>(`clubs/${club.id}`, 60);
        const courts = detail?.courts ?? [];
        const slotEntries = await Promise.all(
          courts.map(async (court) => {
            try {
              const slots =
                (await fetchPublic<Slot[]>(
                  `courts/${court.id}/availability?date=${dateKey}`,
                  30,
                )) ?? [];
              return [court.id, slots] as const;
            } catch {
              return [court.id, [] as Slot[]] as const;
            }
          }),
        );
        return [
          club.id,
          aggregateAvailability(club.id, detail, courts, new Map(slotEntries)),
        ] as const;
      } catch {
        return [
          club.id,
          { clubId: club.id, area: "", address: "", slots: [] } satisfies ClubAvailability,
        ] as const;
      }
    }),
  );
  return Object.fromEntries(entries);
}

export default async function HomePage() {
  const todayKey = toDateKey(new Date());
  let home: HomeData | null = null;
  try {
    home = await fetchPublic<HomeData>("home?count=12", 60);
  } catch {
    home = null;
  }

  const availability = home?.clubs.length
    ? await loadAvailability(home.clubs, todayKey)
    : {};

  return (
    <HomeExperience
      initialHome={home}
      initialAvailability={availability}
      todayKey={todayKey}
    />
  );
}

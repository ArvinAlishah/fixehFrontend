import { proxyPath } from "@/lib/fetcher";
import { formatTime, parseApiDateTime } from "@/lib/format";
import type { ClubDetail, CourtSummary, FeaturedClub, Slot } from "@/lib/types";

export type ClubSlot = {
  startTime: string;
  endTime: string;
  timeLabel: string;
  hour: number;
  price: number;
  available: boolean;
  courtId: number;
  courtName: string;
  discounted: boolean;
};

export type ClubAvailability = {
  clubId: number;
  area: string;
  address: string;
  slots: ClubSlot[];
};

const tehranHourFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Tehran",
  hour: "2-digit",
  hourCycle: "h23",
});

function tehranHour(date: Date): number {
  const hour = Number(tehranHourFormatter.format(date));
  return Number.isFinite(hour) ? hour : 0;
}

function areaFromAddress(address: string | null | undefined, cityName: string): string {
  const parts = (address ?? "")
    .split("،")
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length > 1) return parts[1];
  return cityName;
}

// یک سانس برای هر ساعت: ارزان‌ترین زمین آزاد؛ اگر همه پر بودند، اولین زمین به‌عنوان رزروشده.
export function aggregateAvailability(
  clubId: number,
  detail: Pick<ClubDetail, "address" | "cityName"> | null,
  courts: CourtSummary[],
  slotsByCourt: Map<number, Slot[]>,
): ClubAvailability {
  const byStart = new Map<string, ClubSlot>();

  for (const court of courts) {
    const slots = slotsByCourt.get(court.id) ?? [];
    for (const slot of slots) {
      const start = parseApiDateTime(slot.startTime);
      const candidate: ClubSlot = {
        startTime: slot.startTime,
        endTime: slot.endTime,
        timeLabel: formatTime(start),
        hour: tehranHour(start),
        price: slot.price,
        available: slot.available,
        courtId: court.id,
        courtName: court.name,
        discounted: slot.price < court.hourlyRate,
      };
      const existing = byStart.get(slot.startTime);
      if (!existing) {
        byStart.set(slot.startTime, candidate);
      } else if (candidate.available && (!existing.available || candidate.price < existing.price)) {
        byStart.set(slot.startTime, candidate);
      }
    }
  }

  return {
    clubId,
    area: areaFromAddress(detail?.address, detail?.cityName ?? ""),
    address: detail?.address ?? "",
    slots: [...byStart.values()].sort((a, b) => a.startTime.localeCompare(b.startTime)),
  };
}

export function openSlots(availability: ClubAvailability | undefined): ClubSlot[] {
  return (availability?.slots ?? []).filter((slot) => slot.available);
}

export function minOpenPrice(availability: ClubAvailability | undefined): number | null {
  const prices = openSlots(availability).map((slot) => slot.price);
  return prices.length ? Math.min(...prices) : null;
}

export function slotTimeLabel(slot: ClubSlot): string {
  return slot.timeLabel;
}

type BatchCourtAvailability = {
  courtId: number;
  courtName: string;
  hourlyRate: number;
  slots: Slot[];
};

type BatchClubAvailability = {
  clubId: number;
  cityName: string;
  address: string | null;
  courts: BatchCourtAvailability[];
};

export async function fetchAvailabilityMap(
  clubs: FeaturedClub[],
  dateKey: string,
): Promise<Record<number, ClubAvailability>> {
  if (clubs.length === 0) return {};
  const clubIds = clubs.map((club) => club.id).join(",");
  const response = await fetch(
    proxyPath(`courts/availability?date=${encodeURIComponent(dateKey)}&clubIds=${clubIds}`),
    { headers: { Accept: "application/json" }, cache: "no-store" },
  );
  if (!response.ok) throw new Error("دریافت سانس‌های زمین ناموفق بود.");

  const rows = (await response.json()) as BatchClubAvailability[];
  const byClub = new Map(rows.map((row) => [row.clubId, row]));
  const entries = clubs.map((club) => {
    const row = byClub.get(club.id);
    if (!row) return [club.id, aggregateAvailability(club.id, null, [], new Map())] as const;
    const courts: CourtSummary[] = row.courts.map((court) => ({
      id: court.courtId,
      name: court.courtName,
      hourlyRate: court.hourlyRate,
      features: [],
      sportId: 0,
      sportName: "",
      isIndoor: false,
    }));
    const slotsByCourt = new Map(row.courts.map((court) => [court.courtId, court.slots ?? []] as const));
    return [
      club.id,
      aggregateAvailability(club.id, { address: row.address ?? "", cityName: row.cityName }, courts, slotsByCourt),
    ] as const;
  });
  return Object.fromEntries(entries);
}

export async function fetchClubAvailability(club: FeaturedClub, dateKey: string): Promise<ClubAvailability> {
  const map = await fetchAvailabilityMap([club], dateKey);
  return map[club.id] ?? aggregateAvailability(club.id, null, [], new Map());
}

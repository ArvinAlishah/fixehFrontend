import type { ClubImage, Review, Slot } from "./types";
import type { ClubStorefront } from "./storefront";
import type { Product } from "./store";

export type CourtSpec = { label: string; value: string };

export type CourtDetail = {
  id: number;
  name: string;
  clubId: number;
  clubName: string;
  cityId?: number;
  cityName: string;
  address?: string | null;
  imageUrl: string | null;
  images?: ClubImage[];
  hourlyRate: number;
  averageRating?: number | null;
  ratingCount?: number;
  features: string[];
  specs: unknown;
  description?: string | null;
  sportId?: number;
  sportName?: string;
  isIndoor?: boolean;
  phoneNumber?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  minimumBookingPayment?: number;
  reviews?: Review[];
  [key: string]: unknown;
};

export type SlotMatrixSlot = {
  id?: number;
  startTime: string;
  endTime: string;
  status: "free" | "booked";
  price?: number | null;
  label?: string | null;
  rawStatus?: string;
};

export type SlotMatrixGroup = {
  id?: number | string;
  title: string;
  slots: SlotMatrixSlot[];
};

export type SlotMatrix = {
  courtId: number;
  courtName: string;
  date: string;
  groups: SlotMatrixGroup[];
};

export type BatchAvailabilityRow = {
  courtId: number;
  date: string;
  availableSlotsCount: number;
};

export type CourtAvailabilityApiSlot = Slot & { status?: string };

export function courtDetailImages(court: CourtDetail): Array<{ id?: number; url: string; alt?: string | null }> {
  const list: Array<{ id?: number; url: string; alt?: string | null }> = [];
  if (Array.isArray(court.images)) {
    for (const image of court.images) {
      if (image?.imageUrl) list.push({ url: image.imageUrl, alt: court.name });
    }
  }
  if (court.imageUrl && !list.some((image) => image.url === court.imageUrl)) {
    list.unshift({ url: court.imageUrl, alt: court.name });
  }
  return list;
}

export function normalizeCourtDetail(raw: unknown): CourtDetail | null {
  if (!raw || typeof raw !== "object") return null;
  const outer = raw as Record<string, unknown>;
  const card = outer.card && typeof outer.card === "object" ? (outer.card as Record<string, unknown>) : outer;
  const id = Number(card.id ?? outer.id);
  if (!Number.isFinite(id)) return null;
  const clubId = Number(card.clubId ?? outer.clubId ?? (outer.club && typeof outer.club === "object" ? (outer.club as Record<string, unknown>).id : NaN));
  const cityName = stringValue(card.cityName) || stringValue(outer.cityName) || stringValue((outer.club as Record<string, unknown> | undefined)?.cityName) || "";
  const clubName = stringValue(card.clubName) || stringValue(outer.clubName) || stringValue((outer.club as Record<string, unknown> | undefined)?.name) || "";
  const images = Array.isArray(outer.images)
    ? (outer.images as unknown[])
        .map((entry) => {
          if (!entry || typeof entry !== "object") return null;
          const image = entry as Record<string, unknown>;
          const imageUrl = stringValue(image.imageUrl) || stringValue(image.url);
          if (!imageUrl) return null;
          return { imageUrl, isMain: Boolean(image.isMain), displayOrder: Number(image.displayOrder ?? 0) || 0 } satisfies ClubImage;
        })
        .filter((entry): entry is ClubImage => entry !== null)
    : [];
  const imageUrl = stringValue(card.imageUrl) || stringValue(outer.imageUrl) || images.find((image) => image.isMain)?.imageUrl || images[0]?.imageUrl || null;
  const ratingCount = numberValue(card.ratingCount ?? card.reviewCount ?? outer.ratingCount ?? outer.reviewCount);
  const average = card.averageRating ?? outer.averageRating;
  return {
    ...outer,
    id,
    name: stringValue(card.name) || stringValue(outer.name) || "زمین ورزشی",
    clubId: Number.isFinite(clubId) ? clubId : 0,
    clubName,
    cityName,
    address: stringValue(card.address) || stringValue(outer.address) || null,
    imageUrl,
    images,
    hourlyRate: numberValue(card.hourlyRate ?? card.price ?? outer.hourlyRate ?? outer.price) ?? 0,
    averageRating: average === null || average === undefined ? null : numberValue(average),
    ratingCount: Math.max(0, Math.round(ratingCount ?? 0)),
    features: Array.isArray(card.features)
      ? card.features.filter((entry): entry is string => typeof entry === "string")
      : Array.isArray(outer.features)
        ? outer.features.filter((entry): entry is string => typeof entry === "string")
        : [],
    specs: outer.specs ?? card.specs ?? null,
    description: stringValue(outer.description) || stringValue(card.description) || null,
    sportId: numberValue(card.sportId) ?? undefined,
    sportName: stringValue(card.sportName) || stringValue(outer.sportName) || undefined,
    isIndoor: typeof card.isIndoor === "boolean" ? card.isIndoor : typeof outer.isIndoor === "boolean" ? outer.isIndoor : undefined,
    phoneNumber: stringValue(outer.phoneNumber) || stringValue(card.phoneNumber) || null,
    latitude: numberValue(card.latitude ?? outer.latitude),
    longitude: numberValue(card.longitude ?? outer.longitude),
    minimumBookingPayment: numberValue(outer.minimumBookingPayment ?? card.minimumBookingPayment) ?? 0,
    reviews: Array.isArray(outer.reviews) ? (outer.reviews as Review[]) : Array.isArray(card.reviews) ? (card.reviews as Review[]) : [],
  };
}

export function normalizeCourtSpecs(specs: unknown): CourtSpec[] {
  if (!specs) return [];
  if (Array.isArray(specs)) {
    return specs
      .map((entry) => {
        if (!entry || typeof entry !== "object") return null;
        const record = entry as Record<string, unknown>;
        const label = stringValue(record.label) || stringValue(record.name) || stringValue(record.key) || stringValue(record.title);
        const value = stringValue(record.value) || stringValue(record.text);
        return label && value ? { label, value } : null;
      })
      .filter((entry): entry is CourtSpec => entry !== null);
  }
  if (typeof specs === "object") {
    return Object.entries(specs as Record<string, unknown>)
      .map(([key, value]) => {
        if (value === null || value === undefined || typeof value === "object") return null;
        const textValue = typeof value === "boolean" ? (value ? "دارد" : "ندارد") : String(value).trim();
        return textValue ? { label: specLabel(key), value: textValue } : null;
      })
      .filter((entry): entry is CourtSpec => entry !== null);
  }
  return [];
}

const SPEC_LABELS: Record<string, string> = {
  surface: "کفپوش",
  courtSurface: "کفپوش",
  dimensions: "ابعاد",
  size: "ابعاد",
  length: "طول",
  width: "عرض",
  lighting: "روشنایی",
  hasLighting: "روشنایی",
  roof: "سقف",
  hasRoof: "سقف",
  isIndoor: "سرپوشیده",
  indoor: "سرپوشیده",
  capacity: "ظرفیت",
  players: "تعداد بازیکن",
  netHeight: "ارتفاع تور",
  walls: "دیواره",
  hasWalls: "دیواره",
  parking: "پارکینگ",
  hasParking: "پارکینگ",
  floorType: "نوع کف",
};

function specLabel(key: string): string {
  return SPEC_LABELS[key] ?? key.replace(/([A-Z])/g, " $1").trim();
}

function stringValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function numberValue(value: unknown): number | null {
  const parsed = Number(value);
  return typeof value === "number" && Number.isFinite(parsed) ? parsed : null;
}

function normalizeMatrixStatus(raw: unknown): "free" | "booked" {
  if (typeof raw === "boolean") return raw ? "free" : "booked";
  const value = String(raw ?? "").toLowerCase();
  if (value === "free" || value === "available" || value === "1" || value === "true") return "free";
  return "booked";
}

function normalizeMatrixSlot(raw: unknown): SlotMatrixSlot | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const startTime = stringValue(record.startTime) || stringValue(record.start) || stringValue(record.time);
  if (!startTime) return null;
  const endTime = stringValue(record.endTime) || stringValue(record.end) || startTime;
  const status = normalizeMatrixStatus(record.status ?? record.isAvailable ?? record.available);
  return {
    id: numberValue(record.id) ?? undefined,
    startTime,
    endTime,
    status,
    price: numberValue(record.price ?? record.hourlyRate),
    label: stringValue(record.label) || null,
    rawStatus: stringValue(record.status),
  };
}

export function normalizeSlotMatrix(raw: unknown): SlotMatrix | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const groupsSource = Array.isArray(record.groups) ? record.groups : [];
  const groups: SlotMatrixGroup[] = [];
  groupsSource.forEach((entry, index) => {
    if (!entry || typeof entry !== "object") return;
    const group = entry as Record<string, unknown>;
    const slotsSource = Array.isArray(group.slots) ? group.slots : Array.isArray(group.items) ? group.items : [];
    const slots = slotsSource.map(normalizeMatrixSlot).filter((slot): slot is SlotMatrixSlot => slot !== null);
    if (slots.length === 0) return;
    groups.push({
      id: typeof group.id === "number" || typeof group.id === "string" ? group.id : index,
      title: stringValue(group.title) || stringValue(group.name) || stringValue(group.label) || `بازه ${index + 1}`,
      slots,
    });
  });
  return {
    courtId: numberValue(record.courtId) ?? 0,
    courtName: stringValue(record.courtName) || "زمین ورزشی",
    date: stringValue(record.date) || "",
    groups,
  };
}

export function normalizeBatchAvailability(raw: unknown): BatchAvailabilityRow[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const record = entry as Record<string, unknown>;
      const courtId = Number(record.courtId);
      if (!Number.isFinite(courtId)) return null;
      return {
        courtId,
        date: stringValue(record.date),
        availableSlotsCount: Math.max(0, Math.round(Number(record.availableSlotsCount ?? record.availableSlots ?? 0) || 0)),
      };
    })
    .filter((entry): entry is BatchAvailabilityRow => entry !== null);
}

export function normalizeStorefrontProducts(raw: unknown): Product[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const record = entry as Record<string, unknown>;
      const id = Number(record.id);
      if (!Number.isFinite(id)) return null;
      return {
        ...record,
        id,
        clubId: record.clubId === null || record.clubId === undefined ? null : Number(record.clubId),
        name: stringValue(record.name) || "محصول",
        description: stringValue(record.description) || null,
        imageUrl: stringValue(record.imageUrl) || null,
        category: Number(record.category ?? 0) || 0,
        price: Number(record.price ?? 0) || 0,
        stockQuantity: Number(record.stockQuantity ?? 0) || 0,
      } as Product;
    })
    .filter((entry): entry is Product => entry !== null);
}

export function normalizeClubStorefront(raw: unknown): ClubStorefront | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  if (!record.club || typeof record.club !== "object") return null;
  return {
    ...(record as unknown as ClubStorefront),
    club: record.club as ClubStorefront["club"],
    courts: Array.isArray(record.courts) ? (record.courts as ClubStorefront["courts"]) : [],
    tournaments: Array.isArray(record.tournaments) ? (record.tournaments as ClubStorefront["tournaments"]) : [],
    openMatches: Array.isArray(record.openMatches) ? (record.openMatches as ClubStorefront["openMatches"]) : [],
    reviews: Array.isArray(record.reviews) ? (record.reviews as ClubStorefront["reviews"]) : [],
    products: normalizeStorefrontProducts(record.products),
  };
}

export function deriveSlotGroupsFromSlots(slots: SlotMatrixSlot[]): SlotMatrixGroup[] {
  const groups: Record<string, SlotMatrixGroup> = {
    morning: { id: "morning", title: "صبح", slots: [] },
    noon: { id: "noon", title: "ظهر", slots: [] },
    afternoon: { id: "afternoon", title: "عصر", slots: [] },
    night: { id: "night", title: "شب", slots: [] },
  };
  for (const slot of slots) {
    const hour = hourOf(slot.startTime);
    const key = hour < 12 ? "morning" : hour < 15 ? "noon" : hour < 19 ? "afternoon" : "night";
    groups[key].slots.push(slot);
  }
  return Object.values(groups).filter((group) => group.slots.length > 0);
}

export function hourOf(time: string): number {
  const direct = /^(\d{1,2}):/.exec(time);
  if (direct) return Number(direct[1]);
  const date = new Date(time);
  if (!Number.isNaN(date.getTime())) {
    // Use the Tehran display hour when the API returns UTC instants.
    const parts = new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Tehran" }).formatToParts(date);
    return Number(parts.find((part) => part.type === "hour")?.value ?? 0);
  }
  return 0;
}

import { toPersianDigits } from "@/lib/jalali";

export type HomeTimeSlot = {
  time: string;
  label: string;
};

export type HomeTimeSlotGroup = {
  id: string;
  title: string;
  slots: HomeTimeSlot[];
};

// Default config until the backend time-slot endpoint (GET /api/locations/time-slots) is finalized.
export const TIME_SLOT_GROUP_CONFIG = [
  { id: "morning", title: "صبح", from: 6, to: 11 },
  { id: "noon", title: "ظهر", from: 12, to: 15 },
  { id: "afternoon", title: "عصر", from: 16, to: 19 },
  { id: "night", title: "شب", from: 20, to: 23 },
] as const;

export const DEFAULT_TIME_SLOT_GROUPS: HomeTimeSlotGroup[] = TIME_SLOT_GROUP_CONFIG.map((group) => ({
  id: group.id,
  title: group.title,
  slots: Array.from({ length: group.to - group.from + 1 }, (_, index) => {
    const hour = group.from + index;
    const time = `${String(hour).padStart(2, "0")}:00`;
    return { time, label: toPersianDigits(time) };
  }),
}));

export const DEFAULT_TIME_SLOT_OPTIONS: HomeTimeSlot[] = DEFAULT_TIME_SLOT_GROUPS.flatMap((group) => group.slots);

export type BackendTimeSlot = {
  id?: number | string;
  startTime?: string | null;
  endTime?: string | null;
  time?: string | null;
  label?: string | null;
  isActive?: boolean | null;
  displayOrder?: number | null;
  [key: string]: unknown;
};

export type BackendTimeSlotGroup = {
  id?: number | string;
  title?: string | null;
  name?: string | null;
  label?: string | null;
  displayOrder?: number | null;
  isActive?: boolean | null;
  startHour?: number | null;
  endHour?: number | null;
  slots?: BackendTimeSlot[] | null;
  [key: string]: unknown;
};

function stringValue(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function clock24FromValue(raw: unknown): string {
  const value = stringValue(raw);
  if (!value) return "";
  const direct = /^(\d{1,2}):(\d{2})/.exec(value);
  if (direct) return `${direct[1].padStart(2, "0")}:${direct[2]}`;
  const parsed = Date.parse(value);
  if (Number.isFinite(parsed)) {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Tehran",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(parsed));
    const hour = parts.find((part) => part.type === "hour")?.value ?? "00";
    const minute = parts.find((part) => part.type === "minute")?.value ?? "00";
    return `${hour}:${minute}`;
  }
  return "";
}

function slotTimeKey(value: unknown): string {
  return clock24FromValue(value) || stringValue(value);
}

export function normalizeTimeSlotGroups(raw: unknown): HomeTimeSlotGroup[] {
  if (!Array.isArray(raw) || raw.length === 0) return DEFAULT_TIME_SLOT_GROUPS;
  const groups = (raw as BackendTimeSlotGroup[])
    .filter((group) => group && typeof group === "object" && group.isActive !== false)
    .map((group, index) => ({ group, index }))
    .sort((a, b) => {
      const aOrder = typeof a.group.displayOrder === "number" ? a.group.displayOrder : Number.MAX_SAFE_INTEGER;
      const bOrder = typeof b.group.displayOrder === "number" ? b.group.displayOrder : Number.MAX_SAFE_INTEGER;
      return aOrder - bOrder || a.index - b.index;
    })
    .map(({ group, index }) => {
      const slotsSource = Array.isArray(group.slots) ? group.slots.filter((slot) => slot && typeof slot === "object" && slot.isActive !== false) : [];
      let normalizedSlots: HomeTimeSlot[] = [];
      if (slotsSource.length > 0) {
        const seen = new Set<string>();
        normalizedSlots = slotsSource
          .map((slot) => {
            const time = clock24FromValue(slot.startTime ?? slot.time);
            if (!time || seen.has(time)) return null;
            seen.add(time);
            const label = stringValue(slot.label) || toPersianDigits(time);
            return { time, label };
          })
          .filter((slot): slot is HomeTimeSlot => slot !== null);
      } else if (typeof group.startHour === "number" && typeof group.endHour === "number" && group.startHour < group.endHour) {
        const startHour = group.startHour;
        const endHour = group.endHour;
        normalizedSlots = Array.from({ length: Math.min(24, Math.ceil(endHour - startHour)) }, (_, slotIndex) => {
          const hour = Math.min(23, Math.max(0, Math.floor(startHour + slotIndex)));
          const time = `${String(hour).padStart(2, "0")}:00`;
          return { time, label: toPersianDigits(time) };
        });
      }
      return {
        id: String(group.id ?? `group-${index}`),
        title: stringValue(group.title) || stringValue(group.name) || stringValue(group.label) || `گروه ${toPersianDigits(index + 1)}`,
        slots: normalizedSlots.sort((a, b) => a.time.localeCompare(b.time)),
      };
    })
    .filter((group) => group.slots.length > 0);
  return groups.length > 0 ? groups : DEFAULT_TIME_SLOT_GROUPS;
}

export function timeSlotOptions(groups: HomeTimeSlotGroup[]): HomeTimeSlot[] {
  return groups.flatMap((group) => group.slots);
}

export function slotTimeSortKey(value: unknown): string {
  return slotTimeKey(value);
}

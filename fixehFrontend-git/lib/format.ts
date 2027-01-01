import { APP_TIMEZONE, PUBLIC_MEDIA_BASE_URL } from "./app-config";

const TEHRAN_UTC_OFFSET = "+03:30";

// زمان‌های API بدون نشانه‌ی منطقه، UTC هستند (همان قرارداد BookingCreateDto.StartTime).
export function parseApiDateTime(value: string): Date {
  const hasOffset = /(Z|[+-]\d{2}:?\d{2})$/i.test(value);
  return new Date(hasOffset ? value : `${value}Z`);
}

const priceFormatter = new Intl.NumberFormat("fa-IR");
const ratingFormatter = new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 });

export function formatPrice(amount: number): string {
  return `${priceFormatter.format(Math.round(amount))} تومان`;
}

export function formatRating(rating: number): string {
  return ratingFormatter.format(rating);
}

export function formatCount(value: number): string {
  return priceFormatter.format(value);
}

const timeFormatter = new Intl.DateTimeFormat("fa-IR", {
  timeZone: APP_TIMEZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const dateTimeFormatter = new Intl.DateTimeFormat("fa-IR", {
  calendar: "persian",
  timeZone: APP_TIMEZONE,
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const dayFormatter = new Intl.DateTimeFormat("fa-IR", {
  calendar: "persian",
  timeZone: APP_TIMEZONE,
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric",
});

export function formatTime(date: Date): string {
  return timeFormatter.format(date);
}

export function formatDateTime(date: Date): string {
  return dateTimeFormatter.format(date);
}

export function formatDay(date: Date): string {
  return dayFormatter.format(date);
}

// کلید تاریخ به وقت تهران به شکل YYYY-MM-DD، همان فرمتی که API برای پارامتر date می‌پذیرد.
export function toDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function addDaysToKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

const TIME_RANGE_PATTERN = /^(\d{1,2}):(\d{2})(?::\d{2})?$/;

const TEHRAN_CLOCK = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Tehran",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function toMinutes(value: string): number | null {
  const trimmed = value.trim();
  const match = TIME_RANGE_PATTERN.exec(trimmed);
  if (match) {
    const hours = Number(match[1]);
    const minutes = Number(match[2]);
    if (hours > 23 || minutes > 59) return null;
    return hours * 60 + minutes;
  }
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return null;
  const parts = TEHRAN_CLOCK.formatToParts(date);
  const hours = Number(parts.find((part) => part.type === "hour")?.value);
  const minutes = Number(parts.find((part) => part.type === "minute")?.value);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  return hours * 60 + minutes;
}

export function formatTimeRange(start: string | null | undefined, end: string | null | undefined): string {
  const startMinutes = start ? toMinutes(start) : null;
  const endMinutes = end ? toMinutes(end) : null;
  if (startMinutes === null || endMinutes === null) {
    return [start?.trim(), end?.trim()].filter(Boolean).join(" تا ");
  }
  const timeLabel = new Intl.DateTimeFormat("fa-IR", {
    timeZone: "UTC",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(Date.UTC(2000, 0, 1, Math.floor(startMinutes / 60), startMinutes % 60)));
  const duration = endMinutes > startMinutes ? endMinutes - startMinutes : 60;
  return `${timeLabel} (${priceFormatter.format(duration)} دقیقه‌ای)`;
}

export function formatShortAddress(city?: string | null, rawAddress?: string | null): string {
  const cleanCity = city?.trim() ?? "";
  const parts = (rawAddress ?? "")
    .split(/[،,]/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length === 0) return cleanCity;
  const street = parts.find((part) => part !== cleanCity) ?? parts[0];
  const truncated = street.length > 40 ? `${street.slice(0, 40).trim()}…` : street;
  return [cleanCity, truncated].filter(Boolean).join(" · ");
}

export function clubCoordinate(value: number | null | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  if (value < -180 || value > 180) return null;
  if (value === 0) return null;
  return value;
}

export function dateKeyToDate(dateKey: string): Date {
  return new Date(`${dateKey}T12:00:00${TEHRAN_UTC_OFFSET}`);
}

export function formatDayTile(dateKey: string) {
  const date = dateKeyToDate(dateKey);
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("fa-IR", { calendar: "persian", timeZone: APP_TIMEZONE, ...options }).format(date);

  return {
    weekday: part({ weekday: "short" }),
    day: part({ day: "numeric" }),
    month: part({ month: "long" }),
  };
}

export function resolveMediaUrl(source: string | null | undefined): string | null {
  if (!source) return null;
  // فقط HTTPS برای منبع بیرونی؛ http:// روی سایت HTTPS با Mixed Content مسدود می‌شود
  if (/^https:\/\//i.test(source)) return source;
  // هر اسکیم دیگری (http:، data:، javascript: و ...) پذیرفته نمی‌شود
  if (/^[a-z][a-z\d+.-]*:/i.test(source)) return null;
  // عکس‌های آپلودشده از مسیر هم‌مبدأ (app/uploads/[folder]/[file]) نمایش داده می‌شوند
  if (source.startsWith("/uploads/")) return source;
  return `${PUBLIC_MEDIA_BASE_URL}${source.startsWith("/") ? "" : "/"}${source}`;
}

export function buildMapUrl(latitude: number | null, longitude: number | null): string | null {
  if (latitude === null || longitude === null) return null;
  return `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`;
}

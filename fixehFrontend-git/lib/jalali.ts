// تبدیل تاریخ میلادی ↔ شمسی (الگوریتم جلالی، بدون وابستگی بیرونی).
// همه‌ی محاسبات روی اجزای تقویمی (سال/ماه/روز) انجام می‌شود و به منطقه‌ی زمانی وابسته نیست.

export type JalaliDate = { jy: number; jm: number; jd: number };
export type GregorianDate = { gy: number; gm: number; gd: number };

export const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
] as const;

// ترتیب از شنبه تا جمعه (شروع هفته در تقویم ایران)
export const JALALI_WEEKDAYS = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
] as const;

export const JALALI_WEEKDAYS_SHORT = ["ش", "ی", "د", "س", "چ", "پ", "ج"] as const;

const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

function div(a: number, b: number): number {
  return ~~(a / b);
}

function mod(a: number, b: number): number {
  return a - ~~(a / b) * b;
}

function jalCal(jy: number): { leap: number; gy: number; march: number } {
  const bl = BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = BREAKS[0]!;
  let jm = 0;
  let jump = 0;
  let leap = -1;

  if (jy < jp || jy >= BREAKS[bl - 1]!) {
    throw new RangeError(`سال شمسی نامعتبر است: ${jy}`);
  }

  for (let i = 1; i < bl; i += 1) {
    jm = BREAKS[i]!;
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;

  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;

  return { leap, gy, march };
}

function g2d(gy: number, gm: number, gd: number): number {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number): GregorianDate {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn: number): JalaliDate {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let jd: number;
  let jm: number;
  let k = jdn - jdn1f;

  if (k >= 0) {
    if (k <= 185) {
      jm = 1 + div(k, 31);
      jd = mod(k, 31) + 1;
      return { jy, jm, jd };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  jm = 7 + div(k, 30);
  jd = mod(k, 30) + 1;
  return { jy, jm, jd };
}

function isValidGregorian(gy: number, gm: number, gd: number): boolean {
  if (!Number.isInteger(gy) || !Number.isInteger(gm) || !Number.isInteger(gd)) return false;
  if (gm < 1 || gm > 12 || gd < 1 || gd > 31) return false;
  const date = new Date(Date.UTC(gy, gm - 1, gd, 12));
  return date.getUTCFullYear() === gy && date.getUTCMonth() === gm - 1 && date.getUTCDate() === gd;
}

export function isJalaliLeapYear(jy: number): boolean {
  try {
    return jalCal(jy).leap === 0;
  } catch {
    return false;
  }
}

export function jalaliMonthLength(jy: number, jm: number): number {
  if (jm < 1 || jm > 12) return 0;
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeapYear(jy) ? 30 : 29;
}

export function toJalali(gy: number, gm: number, gd: number): JalaliDate {
  if (!isValidGregorian(gy, gm, gd)) throw new RangeError("تاریخ میلادی نامعتبر است");
  return d2j(g2d(gy, gm, gd));
}

export function toGregorian(jy: number, jm: number, jd: number): GregorianDate {
  if (!Number.isInteger(jy) || !Number.isInteger(jm) || !Number.isInteger(jd)) {
    throw new RangeError("تاریخ شمسی نامعتبر است");
  }
  if (jm < 1 || jm > 12 || jd < 1 || jd > jalaliMonthLength(jy, jm)) {
    throw new RangeError("تاریخ شمسی نامعتبر است");
  }
  return d2g(j2d(jy, jm, jd));
}

function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

export function toDateKeyFromGregorian(gy: number, gm: number, gd: number): string {
  return `${gy}-${pad2(gm)}-${pad2(gd)}`;
}

export function parseDateKey(dateKey: string): GregorianDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateKey);
  if (!match) return null;
  const gy = Number(match[1]);
  const gm = Number(match[2]);
  const gd = Number(match[3]);
  return isValidGregorian(gy, gm, gd) ? { gy, gm, gd } : null;
}

export function jalaliToDateKey(jy: number, jm: number, jd: number): string {
  const { gy, gm, gd } = toGregorian(jy, jm, jd);
  return toDateKeyFromGregorian(gy, gm, gd);
}

export function dateKeyToJalali(dateKey: string): JalaliDate | null {
  const parts = parseDateKey(dateKey);
  if (!parts) return null;
  try {
    return toJalali(parts.gy, parts.gm, parts.gd);
  } catch {
    return null;
  }
}

// روز هفته‌ی تاریخ میلادی (YYYY-MM-DD) با شروع شنبه = 0
export function dateKeyWeekday(dateKey: string): number {
  const parts = parseDateKey(dateKey);
  if (!parts) return 0;
  const day = new Date(Date.UTC(parts.gy, parts.gm - 1, parts.gd, 12)).getUTCDay();
  return (day + 1) % 7;
}

// جابه‌جایی تقویمی خالص روی تاریخ میلادی (بدون درگیر شدن با ساعت/منطقه‌ی زمانی)
export function addCalendarDays(gy: number, gm: number, gd: number, days: number): GregorianDate {
  const date = new Date(Date.UTC(gy, gm - 1, gd, 12));
  date.setUTCDate(date.getUTCDate() + days);
  return {
    gy: date.getUTCFullYear(),
    gm: date.getUTCMonth() + 1,
    gd: date.getUTCDate(),
  };
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const parts = parseDateKey(dateKey);
  if (!parts) return dateKey;
  const next = addCalendarDays(parts.gy, parts.gm, parts.gd, days);
  return toDateKeyFromGregorian(next.gy, next.gm, next.gd);
}

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

export function toPersianDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (digit) => PERSIAN_DIGITS[Number(digit)]!);
}

export function toEnglishDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

export type JalaliFormatOptions = {
  withWeekday?: boolean;
  numeric?: boolean;
  withYear?: boolean;
};

// قالب‌بندی تاریخ میلادی (YYYY-MM-DD) به شمسی؛ پیش‌فرض: «۱۸ دی ۱۴۰۴»
export function formatJalaliDate(dateKey: string, options: JalaliFormatOptions = {}): string {
  const j = dateKeyToJalali(dateKey);
  if (!j) return "";
  const { withWeekday = false, numeric = false, withYear = true } = options;
  let text: string;
  if (numeric) {
    text = withYear
      ? `${toPersianDigits(j.jy)}/${toPersianDigits(pad2(j.jm))}/${toPersianDigits(pad2(j.jd))}`
      : `${toPersianDigits(j.jm)}/${toPersianDigits(pad2(j.jd))}`;
  } else {
    const month = JALALI_MONTHS[j.jm - 1] ?? "";
    text = withYear
      ? `${toPersianDigits(j.jd)} ${month} ${toPersianDigits(j.jy)}`
      : `${toPersianDigits(j.jd)} ${month}`;
  }
  if (!withWeekday) return text;
  const weekday = JALALI_WEEKDAYS[dateKeyWeekday(dateKey)] ?? "";
  return `${weekday} ${text}`;
}

export function formatJalaliMonth(jy: number, jm: number): string {
  return `${JALALI_MONTHS[jm - 1] ?? ""} ${toPersianDigits(jy)}`;
}

// کلید تاریخ میلادی از یک آبجکت Date بر اساس تقویم محلی مرورگر (نه UTC)
export function localDateKey(date: Date = new Date()): string {
  return toDateKeyFromGregorian(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

// کلید تاریخ امروز به وقت تهران (برای پارامترهای API که قراردادشان تاریخ تهران است)
export function tehranDateKey(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

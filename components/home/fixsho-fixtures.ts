// داده‌های تکمیلی فیکس‌شو: بک‌اند فعلی امتیاز منصف‌بازی، نرخ برد و ساعت ترجیحی را برنمی‌گرداند،
// بنابراین این سه مقدار به‌صورت قطعی (deterministic) از روی شناسه و نام بازیکن ساخته می‌شوند.

export type SkillFilter = "all" | "beginner" | "intermediate" | "advanced";

export const SKILL_FILTERS: { value: SkillFilter; label: string }[] = [
  { value: "all", label: "همه سطوح" },
  { value: "beginner", label: "مبتدی" },
  { value: "intermediate", label: "متوسط" },
  { value: "advanced", label: "حرفه‌ای" },
];

export const CITY_NAMES: Record<number, string> = {
  1: "تهران",
  2: "کرج",
  3: "اصفهان",
  4: "شیراز",
  5: "مشهد",
};

export function cityNameFromId(cityId: number | null | undefined): string {
  if (!cityId) return "ایران";
  return CITY_NAMES[cityId] ?? "ایران";
}

export function skillCategory(level: number | null | undefined): Exclude<SkillFilter, "all"> {
  if (!level || level <= 2) return "beginner";
  if (level === 3) return "intermediate";
  return "advanced";
}

export function skillLabel(level: number | null | undefined): string {
  if (!level) return "سطح نامشخص";
  if (level <= 2) return "مبتدی";
  if (level === 3) return "متوسط";
  return "حرفه‌ای";
}

export type PlayerFallback = {
  fairPlay: number;
  winRate: number;
  preferredTime: string;
};

const PREFERRED_TIMES = [
  "عصرها، ۱۸ تا ۲۱",
  "شب‌ها، ۲۰ تا ۲۳",
  "صبح‌ها، ۸ تا ۱۱",
  "بعدازظهرها، ۱۴ تا ۱۷",
];

export function playerFallback(playerProfileId: number, name: string): PlayerFallback {
  const seed = ((playerProfileId * 2654435761 + name.length * 97) >>> 0) % 100000;
  return {
    fairPlay: Number((4.1 + (seed % 9) / 10).toFixed(1)),
    winRate: 38 + ((seed >> 4) % 35),
    preferredTime: PREFERRED_TIMES[seed % PREFERRED_TIMES.length],
  };
}

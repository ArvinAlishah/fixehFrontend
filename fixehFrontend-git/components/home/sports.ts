import type { Sport } from "@/lib/types";

export type SportIconKey = "padel" | "tennis" | "football" | "other";

const SLUG_ICONS: Record<string, SportIconKey> = {
  padel: "padel",
  tennis: "tennis",
  football: "football",
  soccer: "football",
  futsal: "football",
};

export function sportIconKey(sport: Pick<Sport, "slug" | "name">): SportIconKey {
  const slug = sport.slug.trim().toLowerCase();
  const bySlug = SLUG_ICONS[slug];
  if (bySlug) return bySlug;
  if (sport.name.includes("پدل")) return "padel";
  if (sport.name.includes("تنیس")) return "tennis";
  if (sport.name.includes("فوتبال") || sport.name.includes("فوتسال")) return "football";
  return "other";
}

export const MAX_VISIBLE_SPORT_TABS = 4;
export const PRIMARY_SPORT_TABS = 3;

// تا ۴ رشته فعال: همه به‌صورت تب مستقیم؛ بیشتر از ۴: ۳ تب اول + «بیشتر»
export function splitSportTabs(sports: Sport[]): { primary: Sport[]; overflow: Sport[] } {
  if (sports.length <= MAX_VISIBLE_SPORT_TABS) return { primary: sports, overflow: [] };
  return { primary: sports.slice(0, PRIMARY_SPORT_TABS), overflow: sports.slice(PRIMARY_SPORT_TABS) };
}

const ARABIC_YEH = /[\u064A\u0649]/g;
const ARABIC_KAF = /\u0643/g;
const ZWNJ = /\u200C/g;
const ZERO_WIDTH = /[\u200B\u200D-\u200F\u202A-\u202E\u2060\uFEFF]/g;
const WHITESPACE = /\s+/g;

export function normalizePersianText(value: string): string {
  return value
    .replace(ARABIC_YEH, "ی")
    .replace(ARABIC_KAF, "ک")
    .replace(ZWNJ, " ")
    .replace(ZERO_WIDTH, "")
    .replace(WHITESPACE, " ")
    .trim()
    .toLowerCase();
}

export function matchesPersianQuery(name: string, query: string): boolean {
  const normalizedQuery = normalizePersianText(query);
  if (!normalizedQuery) return true;
  const normalizedName = normalizePersianText(name);
  if (normalizedName.includes(normalizedQuery)) return true;
  return normalizedName.replace(/ /g, "").includes(normalizedQuery.replace(/ /g, ""));
}

export function sortByPersianName<T extends { name: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.name.localeCompare(b.name, "fa"));
}

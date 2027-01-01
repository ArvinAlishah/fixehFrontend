import type { ClubImage } from "./types";

export const OWNER_ROLE = "ClubOwner";
export const MAX_CLUB_IMAGES = 14;
export const MAX_COURT_IMAGES = 14;
export const MAX_FEATURES = 20;
export const MAX_TAGS = 20;

export function parseListInput(value: string): string[] {
  const items = value
    .split(/[,،\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
  return Array.from(new Set(items));
}

export function joinListInput(items: string[]): string {
  return items.join("، ");
}

export function parseOptionalNumber(value: string): number | null {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function isHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

// عکس معتبر: آپلود خود سیستم یا آدرس قدیمی که از قبل ثبت شده (سرور تصمیم نهایی را می‌گیرد)
export function isImageRef(value: string): boolean {
  return value.startsWith("/uploads/") || isHttpUrl(value);
}

export function imageUrlsInOrder(images: ClubImage[]): string[] {
  return [...images]
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((image) => image.imageUrl);
}

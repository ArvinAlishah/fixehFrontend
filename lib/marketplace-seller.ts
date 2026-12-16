import { proxyPath } from "./fetcher";
import type { StatusTone } from "./labels";

// ---------- انواع و وضعیت‌های آگهی (مطابق enum های بک‌اند) ----------

export const ListingType = {
  CourtForSale: 1,
  ClubForSale: 2,
  LandForSale: 3,
  ClubShare: 4,
} as const;

export const LISTING_TYPE_OPTIONS: { value: number; label: string }[] = [
  { value: ListingType.CourtForSale, label: "زمین پدل (فروش)" },
  { value: ListingType.ClubForSale, label: "باشگاه (فروش)" },
  { value: ListingType.LandForSale, label: "زمین (فروش)" },
  { value: ListingType.ClubShare, label: "سهم باشگاه" },
];

export const LISTING_MAX_IMAGES = 10;

export const ListingStatus = {
  Draft: 1,
  PendingReview: 2,
  Published: 3,
  Reserved: 4,
  Sold: 5,
  Expired: 6,
  Rejected: 7,
} as const;

export const LISTING_STATUS: Record<number, { label: string; tone: StatusTone }> = {
  [ListingStatus.Draft]: { label: "پیش‌نویس", tone: "neutral" },
  [ListingStatus.PendingReview]: { label: "در انتظار بررسی", tone: "warning" },
  [ListingStatus.Published]: { label: "منتشر شده", tone: "success" },
  [ListingStatus.Reserved]: { label: "رزرو شده", tone: "info" },
  [ListingStatus.Sold]: { label: "فروخته شده", tone: "neutral" },
  [ListingStatus.Expired]: { label: "منقضی شده", tone: "neutral" },
  [ListingStatus.Rejected]: { label: "رد شده", tone: "danger" },
};

export function listingStatusMeta(status: number): { label: string; tone: StatusTone } {
  return LISTING_STATUS[status] ?? { label: "نامشخص", tone: "neutral" };
}

// آیا این نوع آگهی «سهم باشگاه» است و نیاز به درصد سهم دارد؟
export function isClubShare(type: number): boolean {
  return type === ListingType.ClubShare;
}

// متراژ و تعداد زمین برای این نوع آگهی معنا دارد؟
export function showsAreaFields(type: number): boolean {
  return type !== ListingType.ClubShare;
}

export function showsCourtsCount(type: number): boolean {
  return type === ListingType.ClubForSale || type === ListingType.LandForSale;
}

// ---------- DTO های بک‌اند (camelCase JSON) ----------

// خروجی GET /api/listings/mine (آرایه، نه صفحه‌بندی‌شده)
export type SellerListingCard = {
  id: number;
  type: number;
  title: string;
  price: number;
  isNegotiable: boolean;
  cityId: number;
  cityName: string;
  mainImageUrl: string | null;
  publishedAt: string | null;
};

// خروجی GET /api/listings/{id} — فروشنده می‌تواند آگهی خودش را در هر وضعیتی ببیند
export type SellerListingDetail = {
  id: number;
  type: number;
  status: number;
  title: string;
  description: string | null;
  price: number;
  isNegotiable: boolean;
  cityId: number;
  cityName: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  areaSquareMeters: number | null;
  courtsCount: number | null;
  sharePercent: number | null;
  sellerName: string;
  imageUrls: string[];
  publishedAt: string | null;
  expiresAt: string | null;
};

// بدنه‌ی POST /api/listings و PUT /api/listings/{id}
export type ListingUpsertPayload = {
  type: number;
  title: string;
  description: string | null;
  price: number;
  isNegotiable: boolean;
  cityId: number;
  address: string | null;
  areaSquareMeters: number | null;
  courtsCount: number | null;
  sharePercent: number | null;
  imageUrls: string[];
};

// پاسخ 202 برای ویرایش آگهی منتشرشده (درخواست ویرایش در انتظار تأیید)
export type ListingRevisionAccepted = { message?: string };

// ---------- کلیدهای SWR ----------

export const sellerKeys = {
  mine: proxyPath("listings/mine"),
  detail: (id: number) => proxyPath(`listings/${id}`),
};

export function isSellerKey(key: unknown): boolean {
  return typeof key === "string" && key.startsWith(proxyPath("listings"));
}

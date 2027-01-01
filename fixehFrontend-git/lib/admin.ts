// نام نقش‌ها و وضعیت عددی باشگاه، طبق Enum و AppRoles سمت سرور
export const ADMIN_ROLES: readonly string[] = ["SuperAdmin", "Admin"];

export const CLUB_STATUS_CODE = {
  PendingReview: 2,
  Approved: 3,
  Rejected: 4,
  Suspended: 5,
} as const;

export type AdminFeedback = { tone: "success" | "error"; text: string };

export type RentalOwnerApplication = {
  id: number;
  userId: number;
  ownerName: string;
  mobile: string;
  businessName: string;
  contactNumber: string;
  isVerified: boolean;
};

export type ListingReviewItem = {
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

export function parsePositiveInt(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export type ReviewTargetType = "Club" | "Court";

export type RatingHistogram = {
  "5": number;
  "4": number;
  "3": number;
  "2": number;
  "1": number;
};

export type ReviewSummary = {
  averageRating: number | null;
  reviewCount: number;
  histogram: RatingHistogram;
};

export type PublicReview = {
  id: number;
  targetType?: string | null;
  targetId?: number | null;
  rating: number;
  comment: string | null;
  authorName: string;
  status?: string | null;
  createdAt?: string | null;
  playerName?: string | null;
  playerAvatarUrl?: string | null;
  [key: string]: unknown;
};

export type ReviewListResult = {
  items: PublicReview[];
  total: number;
  page: number;
  pageSize: number;
};

export function emptyHistogram(): RatingHistogram {
  return { "5": 0, "4": 0, "3": 0, "2": 0, "1": 0 };
}

export function emptyReviewSummary(): ReviewSummary {
  return { averageRating: null, reviewCount: 0, histogram: emptyHistogram() };
}

function toInt(value: unknown, fallback = 0): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed) : fallback;
}

export function normalizeReviewSummary(raw: unknown): ReviewSummary {
  if (!raw || typeof raw !== "object") return emptyReviewSummary();
  const record = raw as Record<string, unknown>;
  const histRaw = record.histogram && typeof record.histogram === "object"
    ? (record.histogram as Record<string, unknown>)
    : {};
  const histogram: RatingHistogram = {
    "5": Math.max(0, toInt(histRaw["5"] ?? histRaw[5])),
    "4": Math.max(0, toInt(histRaw["4"] ?? histRaw[4])),
    "3": Math.max(0, toInt(histRaw["3"] ?? histRaw[3])),
    "2": Math.max(0, toInt(histRaw["2"] ?? histRaw[2])),
    "1": Math.max(0, toInt(histRaw["1"] ?? histRaw[1])),
  };
  const reviewCount = Math.max(0, toInt(record.reviewCount ?? record.count));
  const averageValue = record.averageRating ?? record.rating;
  const averageNumber = averageValue === null || averageValue === undefined ? null : Number(averageValue);
  const averageRating = reviewCount > 0 && averageNumber !== null && Number.isFinite(averageNumber) ? averageNumber : null;
  return { averageRating, reviewCount, histogram };
}

export function normalizePublicReview(raw: unknown): PublicReview | null {
  if (!raw || typeof raw !== "object") return null;
  const record = raw as Record<string, unknown>;
  const rating = toInt(record.rating);
  if (rating < 1 || rating > 5) return null;
  return {
    ...record,
    id: toInt(record.id),
    targetType: typeof record.targetType === "string" ? record.targetType : null,
    targetId: record.targetId === undefined || record.targetId === null ? null : toInt(record.targetId),
    rating,
    comment: typeof record.comment === "string" ? record.comment : null,
    authorName:
      (typeof record.authorName === "string" && record.authorName.trim()) ||
      (typeof record.playerName === "string" && record.playerName.trim()) ||
      "کاربر فیکسه",
    status: typeof record.status === "string" ? record.status : null,
    createdAt: typeof record.createdAt === "string" ? record.createdAt : null,
  };
}

export function normalizeReviewList(raw: unknown): ReviewListResult {
  if (Array.isArray(raw)) {
    const items = raw.map(normalizePublicReview).filter((item): item is PublicReview => item !== null);
    return { items, total: items.length, page: 1, pageSize: items.length || 10 };
  }
  if (!raw || typeof raw !== "object") return { items: [], total: 0, page: 1, pageSize: 10 };
  const record = raw as Record<string, unknown>;
  const source = Array.isArray(record.items) ? record.items : Array.isArray(record.reviews) ? record.reviews : [];
  const items = source.map(normalizePublicReview).filter((item): item is PublicReview => item !== null);
  return {
    items,
    total: Math.max(items.length, toInt(record.total, items.length)),
    page: Math.max(1, toInt(record.page, 1)),
    pageSize: Math.max(1, toInt(record.pageSize ?? record.limit, 10)),
  };
}

export function isPendingReviewStatus(status: string | null | undefined): boolean {
  if (!status) return true;
  return status.toLowerCase() === "pending" || status === "در انتظار تأیید";
}

export function reviewStatusLabel(status: string | null | undefined): string {
  const normalized = (status ?? "").toLowerCase();
  if (normalized === "approved" || normalized === "2" || normalized === "accepted") return "تأییدشده";
  if (normalized === "rejected" || normalized === "3" || normalized === "declined") return "ردشده";
  if (normalized === "pending" || normalized === "1" || normalized === "") return "در انتظار تأیید";
  return status ?? "در انتظار تأیید";
}

export function histogramTotal(histogram: RatingHistogram): number {
  return histogram["5"] + histogram["4"] + histogram["3"] + histogram["2"] + histogram["1"];
}

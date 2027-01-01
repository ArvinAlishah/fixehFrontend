import { apiFetcher, proxyPath } from "./fetcher";
import { ApiError } from "./errors";
import type { Booking, Paged } from "./types";
import type { PlayerStats } from "./profile";

export type Favorite = { id: number; type: string | null; clubId: number | null; clubName: string | null; courtId: number | null; courtName: string | null; createdAt: string };
export type PaymentStatus = { paymentId: number; entityType: string | null; entityId: number; gatewayKey: string | null; status: string | null; amountToman: number; verifiedAt: string | null; canRetry: boolean; referenceCode: string | null };
export type PaymentReceipt = Omit<PaymentStatus, "canRetry"> & { summary: string | null };
export type LedgerDetail = { id: number; type: number; direction: number; amount: number; balanceAfter: number; referenceType: string | null; referenceId: number | null; description: string | null; createdAt: string };
export type SportPreference = { sportId: number; name: string; slug: string; skillLevel?: number | null; attributes: Record<string, string> };
export type SportAttribute = { key: string; label: string; type: string; allowedValues: string[] };
export type SportSchema = { id: number; name: string; slug: string; iconUrl: string | null; attributes: SportAttribute[] };
export type HubModule = "sports" | "followers" | "following" | "statistics" | "wallet" | "notifications" | "role";
export type ProfileOverview = { userId: number; profileId: number; displayName: string; username: string | null; avatarUrl: string | null; bio: string | null; isCoach: boolean; city: string | null; province: string | null; joinedAt: string | null; followersCount: number | null; followingCount: number | null; matchesCount: number | null; winsCount: number | null; winRate: number | null; sports: SportPreference[]; walletBalance: number | null; notificationsCount: number | null; unavailableModules: HubModule[] };
export type HubStats = Omit<PlayerStats, "winRate"> & { winRate: number | null };
export type ProfileMatch = { id: number; title: string | null; status: number; startAt: string | null; sportId: number | null };
export type ProfileActivity = { id: number; tournamentId: number; tournamentName: string; teamName: string; status: "PendingPartner" | "Registered" | "Withdrawn" | "Rejected"; createdAt: string };

export type ProfileSummary = {
  profileId: number;
  userId: number;
  displayName: string;
  username: string | null;
  city: string | null;
  avatarUrl: string | null;
  isPrivate: boolean;
  bookingsCount: number;
  activitiesCount: number;
  friendsCount: number;
};

export const hubContracts = { overview: true, sportsPreferences: true, sportsSchema: true, sportFilter: true, matchHistory: true, activities: true } as const;
export const overviewKey = proxyPath("profile/overview");
export const summaryKey = proxyPath("profile/summary");

function parseProfileSummary(value: unknown): ProfileSummary {
  if (!value || typeof value !== "object") throw new ApiError(502, "پاسخ خلاصه پروفایل معتبر نیست.");
  const record = value as Record<string, unknown>;
  const profileId = typeof record.profileId === "number" && Number.isFinite(record.profileId) ? record.profileId : null;
  const userId = typeof record.userId === "number" && Number.isFinite(record.userId) ? record.userId : null;
  if (profileId === null || userId === null || typeof record.displayName !== "string" || typeof record.isPrivate !== "boolean") {
    throw new ApiError(502, "پاسخ خلاصه پروفایل معتبر نیست.");
  }
  const count = (key: "bookingsCount" | "activitiesCount" | "friendsCount") => {
    const raw = record[key];
    if (typeof raw !== "number" || !Number.isFinite(raw)) throw new ApiError(502, "پاسخ خلاصه پروفایل معتبر نیست.");
    return raw;
  };
  const nullableString = (key: "username" | "city" | "avatarUrl") => {
    const raw = record[key];
    return typeof raw === "string" ? raw : null;
  };
  return {
    profileId,
    userId,
    displayName: record.displayName,
    username: nullableString("username"),
    city: nullableString("city"),
    avatarUrl: nullableString("avatarUrl"),
    isPrivate: record.isPrivate,
    bookingsCount: count("bookingsCount"),
    activitiesCount: count("activitiesCount"),
    friendsCount: count("friendsCount"),
  };
}

export async function fetchProfileSummary(key = summaryKey): Promise<ProfileSummary | null> {
  try {
    return parseProfileSummary(await apiFetcher<unknown>(key));
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.code?.toUpperCase() === "PROFILE_NOT_FOUND")) {
      return null;
    }
    throw error;
  }
}
export const sportsKey = proxyPath("profile/sports");
export const sportsSchemaKey = proxyPath("sports/schema");
export const ACTIVITY_STATUS: Record<ProfileActivity["status"], string> = { PendingPartner: "در انتظار هم‌تیمی", Registered: "ثبت‌نام‌شده", Withdrawn: "انصراف‌داده", Rejected: "ردشده" };
export const MATCH_STATUS: Record<number, string> = { 1: "پیش‌نویس", 2: "در حال جذب بازیکن", 3: "تکمیل ظرفیت", 4: "در انتظار پرداخت", 5: "تأییدشده", 6: "در حال برگزاری", 7: "پایان‌یافته", 8: "لغوشده", 9: "منقضی‌شده" };
const SPORT_NAMES: Record<string, string> = { padel: "پدل", tennis: "تنیس", badminton: "بدمینتون", squash: "اسکواش", "table-tennis": "تنیس روی میز", football: "فوتبال", futsal: "فوتسال", basketball: "بسکتبال", volleyball: "والیبال", swimming: "شنا", gym: "باشگاه بدنسازی", fitness: "تناسب اندام", pickleball: "پیکل‌بال" };
const ATTRIBUTE_LABELS: Record<string, string> = { dominantHand: "دست غالب", preferredSide: "سمت بازی", position: "پست بازی" };
const ATTRIBUTE_VALUES: Record<string, string> = { right: "راست", left: "چپ", both: "هر دو", any: "فرقی ندارد", goalkeeper: "دروازه‌بان", defender: "مدافع", midfielder: "هافبک", forward: "مهاجم", striker: "مهاجم نوک", winger: "بازیکن کناری", pivot: "محور", fixo: "مدافع عقب", ala: "بازیکن کناری", pointGuard: "گارد رأس", shootingGuard: "شوتینگ گارد", smallForward: "فوروارد کوچک", powerForward: "فوروارد قدرتی", center: "سنتر", setter: "پاسور", libero: "لیبرو", outsideHitter: "دریافت‌کننده قدرتی", oppositeHitter: "پشت‌خط‌زن", opposite: "پشت‌خط‌زن", middleBlocker: "مدافع میانی", all: "همه پست‌ها" };
const hasPersian = (value: string) => /[\u0600-\u06ff]/.test(value);
export function sportLabel(sport: { name: string; slug: string }) { return hasPersian(sport.name) ? sport.name : SPORT_NAMES[sport.slug] || "ورزش دیگر"; }
export function attributeLabel(attribute: SportAttribute, index: number) { return hasPersian(attribute.label) ? attribute.label : ATTRIBUTE_LABELS[attribute.key] || `ویژگی اختیاری ${new Intl.NumberFormat("fa-IR").format(index + 1)}`; }
export function attributeValueLabel(value: string, index: number) { return hasPersian(value) ? value : ATTRIBUTE_VALUES[value] || ATTRIBUTE_VALUES[value.replace(/[-_ ]([a-z])/g, (_, letter: string) => letter.toUpperCase())] || `گزینه ${new Intl.NumberFormat("fa-IR").format(index + 1)}`; }

export function bookingsKey(page = 1, status = "", sportId = "") {
  const query = new URLSearchParams({ page: String(page), pageSize: "20" });
  if (status) query.set("status", status);
  if (sportId) query.set("sportId", sportId);
  return proxyPath(`bookings/mine?${query}`);
}
export function matchesKey(page = 1, sportId = "", status = "") {
  const query = new URLSearchParams({ page: String(page), pageSize: "20" });
  if (sportId) query.set("sportId", sportId);
  if (status) query.set("status", status);
  return proxyPath(`profile/matches?${query}`);
}
export function statsKey(sportId = "") { return proxyPath(`profile/stats${sportId ? `?sportId=${encodeURIComponent(sportId)}` : ""}`); }
export function activitiesKey(page = 1) { return proxyPath(`profile/activities?page=${page}&pageSize=20`); }
export function normalizePage<T>(value: unknown): Paged<T> {
  if (!value || typeof value !== "object") throw new ApiError(502, "پاسخ فهرست معتبر نیست.");
  const result = value as Record<string, unknown>;
  if (!Array.isArray(result.items) || !Number.isInteger(result.total) || Number(result.total) < 0 || !Number.isInteger(result.page) || Number(result.page) < 1 || !Number.isInteger(result.pageSize) || Number(result.pageSize) < 1) throw new ApiError(502, "صفحه‌بندی فهرست معتبر نیست.");
  return { items: result.items as T[], total: Number(result.total), page: Number(result.page), pageSize: Number(result.pageSize) };
}
export function normalizeBookings(value: unknown): Paged<Booking> {
  if (Array.isArray(value)) return { items: value, total: value.length, page: 1, pageSize: value.length || 20 };
  if (value && typeof value === "object" && "items" in value && value.items === null) return normalizePage<Booking>({ ...value, items: [] });
  return normalizePage<Booking>(value);
}
export async function fetchBookings(key: string) { return normalizeBookings(await apiFetcher<unknown>(key)); }
export async function fetchPage<T>(key: string) { return normalizePage<T>(await apiFetcher<unknown>(key)); }
export async function fetchList<T>(key: string): Promise<T[]> {
  const result = await apiFetcher<unknown>(key);
  if (!Array.isArray(result)) throw new ApiError(502, "پاسخ فهرست معتبر نیست.");
  return result as T[];
}

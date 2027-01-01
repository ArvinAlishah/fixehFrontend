// نوع‌ها و برچسب‌های پروفایل بازیکن؛ مقدار enumها طبق سرور عددی‌اند
export type Profile = {
  userId: number;
  mobile: string;
  name: string;
  lastName: string;
  email: string | null;
  gender: number;
  cityId: number;
  provinceId: number;
  playerProfileId: number;
  description: string | null;
  avatarUrl: string | null;
  avatarUpdatedAt?: string | null;
  skillLevel: number | null;
  status: number;
  dominantHand: number | null;
  preferredSide: number | null;
};

export function versionAvatarUrl(url: string | null | undefined, version?: string | null): string | null {
  if (!url) return null;
  if (!version) return url;
  if (/(?:^|[?&])v=/.test(url)) return url;
  return `${url}${url.includes("?") ? "&" : "?"}v=${encodeURIComponent(version)}`;
}

export type ProfileUpdatePayload = {
  name: string;
  lastName: string;
  email: string | null;
  gender: number;
  cityId: number;
  description: string | null;
  avatarUrl: string | null;
  skillLevel: number | null;
  status: number;
  dominantHand: number | null;
  preferredSide: number | null;
};

export function toProfilePayload(
  profile: Profile,
  overrides: Partial<ProfileUpdatePayload> = {},
): ProfileUpdatePayload {
  return {
    name: profile.name.trim(),
    lastName: profile.lastName.trim(),
    email: profile.email?.trim() || null,
    gender: profile.gender,
    cityId: profile.cityId,
    description: profile.description?.trim() || null,
    avatarUrl: profile.avatarUrl,
    skillLevel: profile.skillLevel,
    status: profile.status,
    dominantHand: profile.dominantHand,
    preferredSide: profile.preferredSide,
    ...overrides,
  };
}

export type RecentResult = { matchId: number; title: string | null; playedAt: string; won: boolean; score: string };

export type PlayerStats = {
  played: number;
  wins: number;
  losses: number;
  winRate: number;
  streak: number;
  recent: RecentResult[];
};

export const GENDER_OPTIONS = [
  { value: 1, label: "مرد" },
  { value: 2, label: "زن" },
];

export const SKILL_OPTIONS = [
  { value: 1, label: "مبتدی" },
  { value: 2, label: "متوسط" },
  { value: 3, label: "متوسط رو به بالا" },
  { value: 4, label: "پیشرفته" },
  { value: 5, label: "حرفه‌ای" },
];

export const HAND_OPTIONS = [
  { value: 1, label: "راست‌دست" },
  { value: 2, label: "چپ‌دست" },
];

export const SIDE_OPTIONS = [
  { value: 1, label: "سمت چپ" },
  { value: 2, label: "سمت راست" },
  { value: 3, label: "هر دو سمت" },
];

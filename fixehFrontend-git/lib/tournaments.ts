import useSWR from "swr";
import { apiFetcher, proxyPath } from "./fetcher";
import type { Paged } from "./types";
import { APP_TIMEZONE } from "./app-config";

// ---------- قراردادهای API (TournamentsController / TournamentManagementController) ----------

export type TournamentCard = {
  id: number;
  clubId: number;
  clubName: string;
  cityName: string;
  title: string;
  bannerUrl: string | null;
  format: TournamentFormat;
  status: TournamentStatus;
  startDate: string;
  endDate: string;
  registrationDeadline: string;
  entryFee: number;
  prizeDescription: string | null;
  teamsCount: number;
  maxTeams: number;
  requiredGender: number | null;
  minSkillLevel: number | null;
  maxSkillLevel: number | null;
};

export type TournamentPlayer = {
  playerProfileId: number;
  name: string;
  avatarUrl: string | null;
  ratingAverage: number;
};

export type TournamentTeam = {
  id: number;
  name: string;
  status: TournamentTeamStatus;
  seed: number | null;
  finalPlacement: number | null;
  player1: TournamentPlayer;
  player2: TournamentPlayer;
};

export type TournamentSetScore = { team1: number; team2: number };

export type TournamentMatch = {
  id: number;
  round: number;
  position: number;
  team1Id: number | null;
  team1Name: string | null;
  team2Id: number | null;
  team2Name: string | null;
  winnerTeamId: number | null;
  team1Sets: number;
  team2Sets: number;
  sets: TournamentSetScore[];
  status: TournamentMatchStatus;
  courtId: number | null;
  courtName: string | null;
  scheduledStart: string | null;
  scheduledEnd: string | null;
};

export type TournamentStandingRow = {
  teamId: number;
  teamName: string;
  played: number;
  wins: number;
  losses: number;
  setsFor: number;
  setsAgainst: number;
  gamesFor: number;
  gamesAgainst: number;
  points: number;
};

export type TournamentDetail = {
  card: TournamentCard;
  description: string | null;
  cancelReason: string | null;
  myTeamId: number | null;
  canManage: boolean;
  teams: TournamentTeam[];
  matches: TournamentMatch[];
  standings: TournamentStandingRow[];
};

export type TournamentUpsertPayload = {
  clubId: number;
  title: string;
  description?: string | null;
  bannerUrl?: string | null;
  format: TournamentFormat;
  startDate: string;
  endDate: string;
  registrationDeadline: string;
  minTeams: number;
  maxTeams: number;
  entryFee: number;
  prizeDescription?: string | null;
  requiredGender?: number | null;
  minSkillLevel?: number | null;
  maxSkillLevel?: number | null;
};

// ---------- enumها (مقدار عددی طبق سرور) ----------

export const TournamentFormat = {
  SingleElimination: 1,
  RoundRobin: 2,
} as const;
export type TournamentFormat = (typeof TournamentFormat)[keyof typeof TournamentFormat];

export const TournamentStatus = {
  Draft: 1,
  RegistrationOpen: 2,
  RegistrationClosed: 3,
  InProgress: 4,
  Completed: 5,
  Cancelled: 6,
} as const;
export type TournamentStatus = (typeof TournamentStatus)[keyof typeof TournamentStatus];

export const TournamentTeamStatus = {
  PendingPartner: 1,
  Registered: 2,
  Withdrawn: 3,
  Rejected: 4,
} as const;
export type TournamentTeamStatus = (typeof TournamentTeamStatus)[keyof typeof TournamentTeamStatus];

export const TournamentMatchStatus = {
  Pending: 1,
  Scheduled: 2,
  Completed: 3,
  Walkover: 4,
  Bye: 5,
} as const;
export type TournamentMatchStatus =
  (typeof TournamentMatchStatus)[keyof typeof TournamentMatchStatus];

// ---------- برچسب‌های فارسی ----------

type Tone = "warning" | "success" | "info" | "neutral" | "danger";

export const TOURNAMENT_STATUS: Record<number, { label: string; tone: Tone }> = {
  [TournamentStatus.Draft]: { label: "پیش‌نویس", tone: "neutral" },
  [TournamentStatus.RegistrationOpen]: { label: "ثبت‌نام باز", tone: "success" },
  [TournamentStatus.RegistrationClosed]: { label: "ثبت‌نام بسته", tone: "warning" },
  [TournamentStatus.InProgress]: { label: "در حال برگزاری", tone: "info" },
  [TournamentStatus.Completed]: { label: "پایان‌یافته", tone: "neutral" },
  [TournamentStatus.Cancelled]: { label: "لغوشده", tone: "danger" },
};

export const TOURNAMENT_FORMAT: Record<number, string> = {
  [TournamentFormat.SingleElimination]: "حذفی",
  [TournamentFormat.RoundRobin]: "لیگی (همه با همه)",
};

export const TEAM_STATUS: Record<number, { label: string; tone: Tone }> = {
  [TournamentTeamStatus.PendingPartner]: { label: "منتظر تأیید هم‌تیمی", tone: "warning" },
  [TournamentTeamStatus.Registered]: { label: "ثبت‌نام‌شده", tone: "success" },
  [TournamentTeamStatus.Withdrawn]: { label: "منصرف‌شده", tone: "danger" },
  [TournamentTeamStatus.Rejected]: { label: "ردشده", tone: "danger" },
};

export const MATCH_STATUS: Record<number, { label: string; tone: Tone }> = {
  [TournamentMatchStatus.Pending]: { label: "در انتظار", tone: "warning" },
  [TournamentMatchStatus.Scheduled]: { label: "زمان‌بندی‌شده", tone: "info" },
  [TournamentMatchStatus.Completed]: { label: "انجام‌شده", tone: "success" },
  [TournamentMatchStatus.Walkover]: { label: "باخت با انصراف", tone: "danger" },
  [TournamentMatchStatus.Bye]: { label: "استراحت (Bye)", tone: "neutral" },
};

// سطح مهارت بازیکن؛ مقدارها طبق PlayerSkillLevel سرور (۱ تا ۵)
export const SKILL_LABELS: Record<number, string> = {
  1: "مبتدی",
  2: "متوسط",
  3: "متوسط رو به بالا",
  4: "پیشرفته",
  5: "حرفه‌ای",
};

export const GENDER_LABELS: Record<number, string> = {
  1: "مردانه",
  2: "زنانه",
};

// ---------- کلیدها و هوک‌های SWR ----------

export const tournamentKeys = {
  list: (query: string) => proxyPath(`tournaments${query}`),
  detail: (id: number) => proxyPath(`tournaments/${id}`),
  mine: () => proxyPath("tournaments/mine"),
};

export type TournamentListFilters = {
  cityId: number | null;
  clubId: number | null;
  status: number | null;
  q: string;
  page: number;
  pageSize: number;
};

export function tournamentListQuery(filters: TournamentListFilters): string {
  const params = new URLSearchParams({
    page: String(filters.page),
    pageSize: String(filters.pageSize),
  });
  if (filters.cityId !== null) params.set("cityId", String(filters.cityId));
  if (filters.clubId !== null) params.set("clubId", String(filters.clubId));
  if (filters.status !== null) params.set("status", String(filters.status));
  if (filters.q) params.set("q", filters.q);
  const text = params.toString();
  return text ? `?${text}` : "";
}

export function useTournamentDetail(id: number) {
  return useSWR<TournamentDetail>(tournamentKeys.detail(id), apiFetcher);
}

export function useMyTournaments(enabled = true) {
  return useSWR<TournamentCard[]>(enabled ? tournamentKeys.mine() : null, apiFetcher);
}

export type TournamentPaged = Paged<TournamentCard>;

// ---------- تبدیل زمان ورودی datetime-local به/از ISO (به وقت تهران) ----------

const TEHRAN_UTC_OFFSET = "+03:30";

// مقدار ISO سرور (UTC) به مقدار ورودی datetime-local به وقت تهران
export function apiDateTimeToInputValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(iso.endsWith("Z") || /[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`));
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

// مقدار ورودی datetime-local (به وقت تهران) به ISO UTC برای ارسال به سرور
export function inputValueToApiDateTime(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  return new Date(`${value}:00${TEHRAN_UTC_OFFSET}`).toISOString();
}

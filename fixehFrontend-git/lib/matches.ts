export type OpenMatch = {
  id: number;
  title: string;
  startAt: string | null;
  endAt: string | null;
  cityName: string | null;
  clubId: number | null;
  clubName: string | null;
  capacity: number;
  acceptedCount: number;
  freeSpots: number;
  pricePerPlayer: number | null;
  creatorName: string;
  creatorRating: number;
  participantAvatars: string[];
};

export type MatchParticipant = {
  id: number;
  playerProfileId: number;
  name: string;
  avatarUrl: string | null;
  joinedAt: string;
  status: number;
};

export type MatchDetail = {
  id: number;
  title: string;
  description: string | null;
  totalCost: number;
  costSplitType?: number;
  visibility?: number;
  joinMode?: number;
  unfilledPolicy?: number;
  capacity: number;
  requiredPlayersCount: number;
  minPlayers: number;
  maxPlayers: number;
  registrationDeadline: string | null;
  paymentDeadline: string | null;
  preferredStartAt: string | null;
  preferredEndAt: string | null;
  cityId: number | null;
  clubId: number | null;
  creatorPlayerProfileId: number;
  status: number;
  participants: MatchParticipant[];
};

export function formatMatchDate(isoDate: string | null): string {
  if (!isoDate) return "زمان نامشخص";
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  }).format(new Date(isoDate));
}

// ---------- نتیجه‌ی مچ (برد/باخت) ----------
export type ResultPlayer = { playerProfileId: number; name: string; avatarUrl: string | null; team: number; isWinner: boolean };
export type MatchResult = {
  matchId: number;
  winnerTeam: number;
  players: ResultPlayer[];
  sets: { teamA: number; teamB: number }[];
  recordedAt: string;
  canEdit: boolean;
  editableUntil: string | null;
};
export type MatchResultState = {
  canRecord: boolean;
  reason: string | null;
  editableUntil: string | null;
  candidates: ResultPlayer[];
  result: MatchResult | null;
};

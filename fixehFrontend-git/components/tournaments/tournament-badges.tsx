import { MATCH_STATUS, TEAM_STATUS, TOURNAMENT_STATUS } from "@/lib/tournaments";

// نشان‌های وضعیت تورنمنت، تیم و بازی؛ مطابق الگوی BookingStatusBadge
export function TournamentStatusBadge({ status }: { status: number }) {
  const meta = TOURNAMENT_STATUS[status] ?? { label: "نامشخص", tone: "neutral" as const };
  return <span className={`badge badge-${meta.tone}`}>{meta.label}</span>;
}

export function TeamStatusBadge({ status }: { status: number }) {
  const meta = TEAM_STATUS[status] ?? { label: "نامشخص", tone: "neutral" as const };
  return <span className={`badge badge-${meta.tone}`}>{meta.label}</span>;
}

export function MatchStatusBadge({ status }: { status: number }) {
  const meta = MATCH_STATUS[status] ?? { label: "نامشخص", tone: "neutral" as const };
  return <span className={`badge badge-${meta.tone}`}>{meta.label}</span>;
}

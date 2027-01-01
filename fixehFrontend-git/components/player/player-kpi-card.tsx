import "./player.css";

export type PlayerKpiIcon = "activity" | "clock" | "wallet" | "users";
export type PlayerKpiTone = "primary" | "info" | "warning" | "neutral";

const ICON_PATHS: Record<PlayerKpiIcon, string> = {
  activity: "M22 12h-4l-3 9L9 3l-3 9H2",
  clock: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zM12 6v6l4 2",
  wallet: "M3 6h18v12H3zM3 10h18M16 14h2",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
};

type PlayerKpiCardProps = {
  label: string;
  value: string;
  hint: string;
  icon: PlayerKpiIcon;
  tone?: PlayerKpiTone;
};

export function PlayerKpiCard({ label, value, hint, icon, tone = "neutral" }: PlayerKpiCardProps) {
  return (
    <article className="player-kpi">
      <div className="player-kpi-head">
        <span className="player-kpi-label">{label}</span>
        <span className="player-kpi-icon" data-tone={tone}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={ICON_PATHS[icon]} />
          </svg>
        </span>
      </div>
      <span className="player-kpi-value" title={value}>
        {value}
      </span>
      <span className="player-kpi-hint">{hint}</span>
    </article>
  );
}

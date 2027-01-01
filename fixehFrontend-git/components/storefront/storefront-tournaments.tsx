import Link from "next/link";
import { formatCount, formatPrice, resolveMediaUrl } from "@/lib/format";
import type { StorefrontTournament } from "@/lib/storefront";
import { SmartImage } from "./storefront-image";
import { TrophyIcon, UsersIcon } from "./storefront-icons";

type StorefrontTournamentsProps = { tournaments: StorefrontTournament[] };

function formatEventDate(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeZone: "Asia/Tehran" }).format(parsed);
}

export function StorefrontTournaments({ tournaments }: StorefrontTournamentsProps) {
  if (tournaments.length === 0) return null;

  return (
    <section id="tournaments" className="sf-section sf-anchor" aria-labelledby="sf-tournaments-title">
      <div className="sf-section-head">
        <div>
          <p className="sf-section-eyebrow">رقابت‌ها</p>
          <h2 id="sf-tournaments-title" className="sf-section-title">
            تورنمنت‌های باشگاه
          </h2>
        </div>
        <span className="sf-count">{formatCount(tournaments.length)} رویداد</span>
      </div>

      <div className="sf-tournament-rail">
        {tournaments.map((tournament) => {
          const progress = tournament.maxTeams > 0
            ? Math.min(100, Math.round((tournament.teamsCount / tournament.maxTeams) * 100))
            : 0;
          return (
            <article key={tournament.id} className="sf-tournament-card">
              <div className="sf-tournament-banner">
                <SmartImage
                  src={resolveMediaUrl(tournament.bannerUrl)}
                  alt={tournament.title}
                  fallbackLabel={tournament.title.charAt(0)}
                />
                {tournament.prizeDescription ? (
                  <span className="sf-tournament-prize">
                    <TrophyIcon size={13} />
                    <span>{tournament.prizeDescription}</span>
                  </span>
                ) : null}
              </div>
              <div className="sf-tournament-body">
                <h3 className="sf-tournament-title">{tournament.title}</h3>
                <p className="sf-tournament-date">
                  {formatEventDate(tournament.startDate)} تا {formatEventDate(tournament.endDate)}
                </p>
                <div className="sf-tournament-teams">
                  <div className="sf-tournament-teams-head">
                    <span>
                      <UsersIcon size={14} />
                      {formatCount(tournament.teamsCount)} از {formatCount(tournament.maxTeams)} تیم
                    </span>
                    <span>{formatCount(progress)}٪</span>
                  </div>
                  <div className="sf-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label="ظرفیت ثبت‌نام تیم‌ها">
                    <span style={{ width: `${progress}%` }} />
                  </div>
                </div>
                <div className="sf-tournament-foot">
                  <strong>{tournament.entryFee > 0 ? formatPrice(tournament.entryFee) : "ورودی رایگان"}</strong>
                  <Link href={`/tournaments/${tournament.id}`} className="sf-btn sf-btn-secondary">
                    جزئیات و ثبت‌نام
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

import Link from "next/link";
import { formatCount, formatDateTime, formatPrice, parseApiDateTime, resolveMediaUrl } from "@/lib/format";
import type { StorefrontTournament } from "@/lib/storefront";

type StorefrontTournamentsProps = { tournaments: StorefrontTournament[] };

export function StorefrontTournaments({ tournaments }: StorefrontTournamentsProps) {
  return (
    <section id="tournaments" className="sf-section" aria-labelledby="sf-tournaments-title">
      <div className="sf-section-head">
        <h2 id="sf-tournaments-title" className="sf-section-title">
          تورنمنت‌ها
        </h2>
        <span className="sf-count">{formatCount(tournaments.length)} مورد</span>
      </div>

      {tournaments.length === 0 ? (
        <p className="sf-empty">تورنمنت پیش‌رویی ثبت نشده است.</p>
      ) : (
        <ul className="sf-list">
          {tournaments.map((tournament) => {
            const bannerUrl = resolveMediaUrl(tournament.bannerUrl);
            return (
              <li key={tournament.id} className="sf-list-item">
                <Link
                  href={`/tournaments/${tournament.id}`}
                  aria-label={`مشاهده ${tournament.title}`}
                  style={{ display: "flex", alignItems: "center", gap: "1rem", width: "100%", color: "inherit", textDecoration: "none" }}
                >
                  <div className="sf-thumb">
                    {bannerUrl ? (
                      <img src={bannerUrl} alt="" loading="lazy" />
                    ) : (
                      <span className="sf-thumb-placeholder" aria-hidden="true">
                        تورنمنت
                      </span>
                    )}
                  </div>
                  <div className="sf-list-body">
                    <h3 className="sf-item-title">{tournament.title}</h3>
                    <p className="sf-item-meta">{formatDateTime(parseApiDateTime(tournament.startDate))}</p>
                    <p className="sf-item-meta">
                      {tournament.entryFee === 0 ? "ورودی رایگان" : `ورودی ${formatPrice(tournament.entryFee)}`} ·{" "}
                      {formatCount(tournament.teamsCount)} از {formatCount(tournament.maxTeams)} تیم
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

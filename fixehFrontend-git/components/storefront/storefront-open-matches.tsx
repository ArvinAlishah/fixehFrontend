import Link from "next/link";
import { formatCount, formatDateTime, formatPrice, formatRating, parseApiDateTime, resolveMediaUrl } from "@/lib/format";
import type { StorefrontOpenMatch } from "@/lib/storefront";
import { SmartImage } from "./storefront-image";
import { UsersIcon } from "./storefront-icons";

const INITIAL_MATCHES = 4;

type StorefrontOpenMatchesProps = { matches: StorefrontOpenMatch[]; clubId: number };

export function StorefrontOpenMatches({ matches }: StorefrontOpenMatchesProps) {
  if (matches.length === 0) return null;
  const visible = matches.slice(0, INITIAL_MATCHES);
  const remaining = matches.length - visible.length;

  return (
    <section id="open-matches" className="sf-section sf-anchor" aria-labelledby="sf-matches-title">
      <div className="sf-section-head">
        <div>
          <p className="sf-section-eyebrow">بازی گروهی</p>
          <h2 id="sf-matches-title" className="sf-section-title">
            بازی‌های آزاد این باشگاه
          </h2>
        </div>
        <span className="sf-count">{formatCount(matches.length)} بازی</span>
      </div>

      <ul className="sf-match-grid">
        {visible.map((match) => {
          const start = match.startAt ? parseApiDateTime(match.startAt) : null;
          const avatarUrl = resolveMediaUrl(match.creatorAvatarUrl);
          return (
            <li key={match.id}>
              <article className="sf-match-card">
                <div className="sf-match-card-head">
                  <h3 className="sf-match-title">{match.title}</h3>
                  <span className={`sf-badge ${match.freeSpots > 0 ? "sf-badge-success" : "sf-badge-muted"}`}>
                    {match.freeSpots > 0 ? `${formatCount(match.freeSpots)} جای خالی` : "تکمیل"}
                  </span>
                </div>
                <p className="sf-match-meta">
                  {start ? formatDateTime(start) : "زمان اعلام نشده"}
                </p>
                <div className="sf-match-foot">
                  <div className="sf-match-creator">
                    <SmartImage
                      src={avatarUrl}
                      alt={match.creatorName}
                      className="sf-avatar"
                      fallbackLabel={match.creatorName.charAt(0)}
                    />
                    <div>
                      <span className="sf-match-creator-name">{match.creatorName}</span>
                      {match.creatorRating > 0 ? (
                        <span className="sf-match-creator-rating">★ {formatRating(match.creatorRating)}</span>
                      ) : null}
                    </div>
                  </div>
                  <span className="sf-match-price">
                    <UsersIcon size={14} />
                    {match.pricePerPlayer ? formatPrice(match.pricePerPlayer) : "رایگان"}
                  </span>
                </div>
                <Link href={`/matches/${match.id}`} className="sf-btn sf-btn-secondary sf-btn-block">
                  مشاهده و پیوستن
                </Link>
              </article>
            </li>
          );
        })}
      </ul>

      {remaining > 0 ? (
        <div className="sf-section-more">
          <Link href="/matches" className="sf-btn sf-btn-ghost">
            مشاهده همه بازی‌های آزاد ({formatCount(matches.length)})
          </Link>
        </div>
      ) : null}
    </section>
  );
}

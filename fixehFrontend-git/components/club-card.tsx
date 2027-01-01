import Link from "next/link";
import { formatCount, formatPrice, formatRating, resolveMediaUrl } from "@/lib/format";
import type { FeaturedClub } from "@/lib/types";

type ClubCardData = Pick<
  FeaturedClub,
  "id" | "name" | "cityName" | "coverImageUrl" | "averageRating" | "ratingCount" | "courtsCount"
> &
  Partial<Pick<FeaturedClub, "minHourlyRate" | "tags">>;

export function ClubCard({ club, matchId }: { club: ClubCardData; matchId?: string }) {
  const coverUrl = resolveMediaUrl(club.coverImageUrl);
  const href = `/clubs/${club.id}${matchId ? `?matchId=${encodeURIComponent(matchId)}` : ""}`;

  return (
    <article className="card entity-card">
      <Link href={href} className="entity-media" aria-label={`مشاهده ${club.name}`} tabIndex={-1}>
        {coverUrl ? (
          <img src={coverUrl} alt="" loading="lazy" />
        ) : (
          <span className="media-placeholder" aria-hidden="true">
            {club.name.charAt(0)}
          </span>
        )}
      </Link>
      <div className="entity-body rf-club-body">
        <div className="rf-club-row">
          <h3 className="h4"><Link href={href}>{club.name}</Link></h3>
          <span>★ {formatRating(club.averageRating)}</span>
        </div>
        <div className="rf-club-row muted small">
          <span>{club.cityName}</span>
          {club.minHourlyRate != null ? <span>از {formatPrice(club.minHourlyRate)}</span> : <span>{formatCount(club.courtsCount)} زمین</span>}
        </div>
      </div>
    </article>
  );
}

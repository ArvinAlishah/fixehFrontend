import Link from "next/link";
import { formatCount, formatPrice, formatRating, resolveMediaUrl } from "@/lib/format";
import type { FeaturedClub } from "@/lib/types";

type ClubCardData = Pick<
  FeaturedClub,
  "id" | "name" | "cityName" | "coverImageUrl" | "averageRating" | "ratingCount" | "courtsCount"
> &
  Partial<Pick<FeaturedClub, "minHourlyRate" | "tags">>;

export function ClubCard({ club }: { club: ClubCardData }) {
  const coverUrl = resolveMediaUrl(club.coverImageUrl);
  const tags = club.tags ?? [];

  return (
    <article className="card entity-card">
      <Link href={`/clubs/${club.id}`} className="entity-media" aria-label={`مشاهده ${club.name}`} tabIndex={-1}>
        {coverUrl ? (
          <img src={coverUrl} alt="" loading="lazy" />
        ) : (
          <span className="media-placeholder" aria-hidden="true">
            {club.name.charAt(0)}
          </span>
        )}
      </Link>
      <div className="entity-body">
        <p className="muted small">{club.cityName}</p>
        <h3 className="h4">
          <Link href={`/clubs/${club.id}`}>{club.name}</Link>
        </h3>
        <p className="meta-row">
          <span>★ {formatRating(club.averageRating)}</span>
          <span className="muted">({formatCount(club.ratingCount)} نظر)</span>
          <span className="muted">{formatCount(club.courtsCount)} زمین</span>
        </p>
        {club.minHourlyRate != null ? (
          <p className="price">از {formatPrice(club.minHourlyRate)} در ساعت</p>
        ) : null}
        {tags.length > 0 ? (
          <ul className="chips" aria-label="امکانات">
            {tags.slice(0, 4).map((tag) => (
              <li key={tag} className="chip">
                {tag}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </article>
  );
}

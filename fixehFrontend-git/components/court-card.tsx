import Link from "next/link";
import { formatCount, formatPrice, formatRating, resolveMediaUrl } from "@/lib/format";
import type { FeaturedCourt } from "@/lib/types";

export function CourtCard({ court }: { court: FeaturedCourt }) {
  const imageUrl = resolveMediaUrl(court.imageUrl);

  return (
    <article className="card entity-card">
      <Link href={`/courts/${court.id}`} className="entity-media" aria-label={`مشاهده ${court.name}`} tabIndex={-1}>
        {imageUrl ? (
          <img src={imageUrl} alt="" loading="lazy" />
        ) : (
          <span className="media-placeholder" aria-hidden="true">
            {court.name.charAt(0)}
          </span>
        )}
      </Link>
      <div className="entity-body">
        <p className="muted small">
          {court.clubName} · {court.cityName}
        </p>
        <h3 className="h4">
          <Link href={`/courts/${court.id}`}>{court.name}</Link>
        </h3>
        <p className="meta-row">
          <span>★ {formatRating(court.averageRating)}</span>
          <span className="muted">({formatCount(court.ratingCount)} نظر)</span>
        </p>
        <p className="price">{formatPrice(court.hourlyRate)} در ساعت</p>
        {court.features.length > 0 ? (
          <ul className="chips" aria-label="امکانات زمین">
            {court.features.slice(0, 4).map((feature) => (
              <li key={feature} className="chip">
                {feature}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </article>
  );
}

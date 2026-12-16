import { formatCount, formatRating, resolveMediaUrl } from "@/lib/format";
import type { StorefrontClub } from "@/lib/storefront";

const yearFormatter = new Intl.NumberFormat("fa-IR", { useGrouping: false });

type StorefrontHeroProps = { club: StorefrontClub };

export function StorefrontHero({ club }: StorefrontHeroProps) {
  const cover = club.images.find((image) => image.isMain) ?? club.images[0];
  const coverUrl = resolveMediaUrl(cover?.imageUrl);
  const subtitle = [club.cityName, club.ownerBusinessName].filter(Boolean).join(" · ");

  return (
    <header className="sf-hero">
      <div className="sf-banner">
        {coverUrl ? (
          <img className="sf-banner-image" src={coverUrl} alt="" />
        ) : (
          <div className="sf-banner-fallback" aria-hidden="true" />
        )}
      </div>

      <div className="container sf-identity">
        <div className="sf-avatar" aria-hidden="true">
          {club.name.charAt(0)}
        </div>

        <div className="sf-title">
          <h1 className="sf-name">{club.name}</h1>
          {subtitle ? <p className="sf-meta">{subtitle}</p> : null}
          <p className="sf-meta">
            امتیاز {formatRating(club.averageRating)} · {formatCount(club.ratingCount)} نظر · تأسیس{" "}
            {yearFormatter.format(club.establishmentYear)}
          </p>
        </div>

        <div className="sf-actions">
          <a className="btn btn-primary" href="#courts">
            رزرو زمین
          </a>
          {club.phoneNumber ? (
            <a className="btn btn-ghost" href={`tel:${club.phoneNumber}`}>
              تماس
            </a>
          ) : null}
        </div>
      </div>
    </header>
  );
}

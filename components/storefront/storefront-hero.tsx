import { buildMapUrl, clubCoordinate, formatCount, formatRating, formatShortAddress } from "@/lib/format";
import type { StorefrontClub } from "@/lib/storefront";
import { ScrollToButton } from "./storefront-actions";
import { StorefrontGallery } from "./storefront-gallery";
import { MapPinIcon, PhoneIcon, RacketIcon } from "./storefront-icons";

const yearFormatter = new Intl.NumberFormat("fa-IR", { useGrouping: false });

type StorefrontHeroProps = {
  club: StorefrontClub;
  courtCount: number;
  sportNames: string[];
  hasImages: boolean;
};

export function StorefrontHero({ club, courtCount, sportNames, hasImages }: StorefrontHeroProps) {
  const addressLine = formatShortAddress(club.cityName, club.address);
  const mapUrl = buildMapUrl(clubCoordinate(club.latitude), clubCoordinate(club.longitude));
  const phoneHref = club.phoneNumber ? `tel:${club.phoneNumber.replace(/[^\d+]/g, "")}` : null;
  const sportLabel = sportNames.length > 0 ? sportNames.join("، ") : "ورزشی";

  return (
    <header className={`sf-hero${hasImages ? "" : " is-text-only"}`}>
      <div className="container sf-hero-grid">
        <div className="sf-hero-head">
          {club.ownerBusinessName ? <p className="sf-hero-eyebrow">{club.ownerBusinessName}</p> : null}
          <h1 className="sf-hero-title">{club.name}</h1>
          <p className="sf-hero-address">
            <MapPinIcon size={16} />
            <span>{addressLine || club.cityName}</span>
          </p>
        </div>

        {hasImages ? (
          <div className="sf-hero-visual">
            <StorefrontGallery images={club.images} clubName={club.name} variant="hero" />
          </div>
        ) : null}

        <div className="sf-hero-body">
          {club.description ? <p className="sf-hero-desc">{club.description}</p> : null}

          <ul className="sf-hero-chips" aria-label="خلاصه باشگاه">
            <li className="sf-chip sf-chip-rating">
              <span className="sf-stars" aria-hidden="true">
                ★
              </span>
              {club.ratingCount > 0 ? (
                <>
                  <strong>{formatRating(club.averageRating)}</strong>
                  <span>({formatCount(club.ratingCount)} نظر)</span>
                </>
              ) : (
                <span>تازه‌افتتاح</span>
              )}
            </li>
            <li className="sf-chip">
              <RacketIcon size={15} />
              <span>
                {formatCount(courtCount)} زمین {sportLabel}
              </span>
            </li>
            {club.establishmentYear > 0 ? (
              <li className="sf-chip">
                <span>تأسیس {yearFormatter.format(club.establishmentYear)}</span>
              </li>
            ) : null}
          </ul>

          <div className="sf-hero-actions">
            {courtCount > 0 ? (
              <ScrollToButton target="courts" className="sf-btn sf-btn-primary sf-btn-lg">
                رزرو زمین
              </ScrollToButton>
            ) : phoneHref ? (
              <a className="sf-btn sf-btn-primary sf-btn-lg" href={phoneHref}>
                <PhoneIcon size={17} />
                <span>تماس با باشگاه</span>
              </a>
            ) : null}
            {phoneHref && courtCount > 0 ? (
              <a className="sf-btn sf-btn-secondary sf-btn-lg" href={phoneHref}>
                <PhoneIcon size={17} />
                <span>تماس</span>
              </a>
            ) : null}
            {mapUrl ? (
              <a className="sf-btn sf-btn-secondary sf-btn-lg" href={mapUrl} target="_blank" rel="noopener noreferrer">
                <MapPinIcon size={17} />
                <span>مسیریابی</span>
              </a>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}

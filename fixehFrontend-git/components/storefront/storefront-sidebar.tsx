import { buildMapUrl, formatCount, formatRating } from "@/lib/format";
import type { StorefrontClub, StorefrontCourt } from "@/lib/storefront";
import { ScrollToButton } from "./storefront-actions";
import {
  AmenityIcon,
  CalendarIcon,
  ExternalLinkIcon,
  MapPinIcon,
  PhoneIcon,
  StarIcon,
} from "./storefront-icons";

const yearFormatter = new Intl.NumberFormat("fa-IR", { useGrouping: false });

type StorefrontSidebarProps = {
  club: StorefrontClub;
  courts: StorefrontCourt[];
};

export function StorefrontSidebar({ club, courts }: StorefrontSidebarProps) {
  const mapUrl = buildMapUrl(club.latitude, club.longitude);
  const phoneHref = club.phoneNumber ? `tel:${club.phoneNumber.replace(/[^\d+]/g, "")}` : null;
  const hasRating = club.ratingCount > 0;
  const sportNames = Array.from(
    new Set(courts.map((court) => court.sportName).filter((name): name is string => Boolean(name))),
  );
  const sportLabel = sportNames.length > 0 ? ` ${sportNames.join("، ")}` : "";
  const visibleTags = club.tags.slice(0, 4);
  const remainingTags = club.tags.length - visibleTags.length;

  return (
    <aside className="sf-aside" aria-label="خلاصه باشگاه">
      <div className="sf-sidebar-card">
        <div className="sf-sidebar-head">
          <div>
            <p className="sf-sidebar-eyebrow">رزرو سریع</p>
            <h2 className="sf-sidebar-title">{club.name}</h2>
          </div>
          {hasRating ? (
            <span className="sf-sidebar-rating" aria-label={`امتیاز ${formatRating(club.averageRating)} از ۵`}>
              <StarIcon size={14} filled />
              <strong>{formatRating(club.averageRating)}</strong>
              <span>({formatCount(club.ratingCount)})</span>
            </span>
          ) : (
            <span className="sf-sidebar-new">باشگاه جدید</span>
          )}
        </div>

        <ul className="sf-sidebar-facts">
          <li>
            <span className="sf-sidebar-fact-icon" aria-hidden="true">
              <MapPinIcon size={16} />
            </span>
            <div>
              <small>شهر و نشانی</small>
              <strong>{club.cityName}</strong>
              {club.address ? <span>{club.address}</span> : null}
            </div>
          </li>
          {courts.length > 0 ? (
            <li>
              <span className="sf-sidebar-fact-icon" aria-hidden="true">
                <CalendarIcon size={16} />
              </span>
              <div>
                <small>زمین‌های قابل رزرو</small>
                <strong>
                  {formatCount(courts.length)} زمین{sportLabel}
                </strong>
              </div>
            </li>
          ) : null}
          <li>
            <span className="sf-sidebar-fact-icon" aria-hidden="true">
              <StarIcon size={16} />
            </span>
            <div>
              <small>سال تأسیس</small>
              <strong>{yearFormatter.format(club.establishmentYear)}</strong>
            </div>
          </li>
        </ul>

        <ScrollToButton target="courts" className="sf-sidebar-cta">
          <CalendarIcon size={18} />
          <span>رزرو زمین</span>
        </ScrollToButton>

        <div className="sf-sidebar-links">
          {phoneHref ? (
            <a className="sf-sidebar-link" href={phoneHref}>
              <PhoneIcon size={16} />
              <span dir="ltr">{club.phoneNumber}</span>
            </a>
          ) : null}
          {mapUrl ? (
            <a className="sf-sidebar-link" href={mapUrl} target="_blank" rel="noopener noreferrer">
              <MapPinIcon size={16} />
              <span>مشاهده روی نقشه</span>
              <ExternalLinkIcon size={13} />
            </a>
          ) : null}
        </div>

        {club.tags.length > 0 ? (
          <div className="sf-sidebar-amenities">
            <p className="sf-sidebar-section-label">امکانات</p>
            <div className="sf-amenity-pills">
              {visibleTags.map((tag) => (
                <span key={tag} className="sf-amenity-pill sf-amenity-pill-sm">
                  <AmenityIcon label={tag} size={14} />
                  {tag}
                </span>
              ))}
              {remainingTags > 0 ? (
                <span className="sf-amenity-pill sf-amenity-pill-sm">+{formatCount(remainingTags)} مورد</span>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}

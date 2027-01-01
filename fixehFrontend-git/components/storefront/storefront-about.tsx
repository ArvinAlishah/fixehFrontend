import { buildMapUrl, clubCoordinate, formatCount, formatRating, formatShortAddress } from "@/lib/format";
import type { StorefrontClub } from "@/lib/storefront";
import { CopyAddressButton } from "./storefront-actions";
import { AmenityIcon, ExternalLinkIcon, MapPinIcon, PhoneIcon } from "./storefront-icons";

const yearFormatter = new Intl.NumberFormat("fa-IR", { useGrouping: false });

type StorefrontAboutProps = { club: StorefrontClub };

export function StorefrontAbout({ club }: StorefrontAboutProps) {
  const mapUrl = buildMapUrl(clubCoordinate(club.latitude), clubCoordinate(club.longitude));
  const phoneHref = club.phoneNumber ? `tel:${club.phoneNumber.replace(/[^\d+]/g, "")}` : null;
  const hasRating = club.ratingCount > 0;
  const shortAddress = formatShortAddress(club.cityName, club.address);

  return (
    <section id="about" className="sf-section sf-anchor" aria-labelledby="sf-about-title">
      <div className="sf-section-head">
        <div>
          <p className="sf-section-eyebrow">شناخت باشگاه</p>
          <h2 id="sf-about-title" className="sf-section-title">
            درباره باشگاه
          </h2>
        </div>
      </div>

      <div className="sf-about-grid">
        <div className="sf-about-main">
          {club.description ? (
            <p className="sf-about-text">{club.description}</p>
          ) : (
            <p className="sf-muted-text">توضیحی برای این باشگاه ثبت نشده است.</p>
          )}

          <h3 className="sf-subtitle">امکانات باشگاه</h3>
          {club.tags.length > 0 ? (
            <ul className="sf-amenity-pills" aria-label="امکانات باشگاه">
              {club.tags.map((tag) => (
                <li key={tag} className="sf-amenity-pill">
                  <AmenityIcon label={tag} size={16} />
                  <span>{tag}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="sf-muted-text">امکاناتی برای این باشگاه ثبت نشده است.</p>
          )}
        </div>

        <aside className="sf-info-card" aria-label="اطلاعات کاربردی باشگاه">
          <h3 className="sf-info-title">اطلاعات کاربردی</h3>
          <dl className="sf-info-list">
            <div className="sf-info-row">
              <dt>
                <MapPinIcon size={16} />
                <span>نشانی</span>
              </dt>
              <dd>
                <span>{shortAddress || "نشانی ثبت نشده است"}</span>
                {club.address ? (
                  <span className="sf-info-actions">
                    <CopyAddressButton value={club.address} className="sf-inline-btn" />
                    {mapUrl ? (
                      <a className="sf-inline-btn" href={mapUrl} target="_blank" rel="noopener noreferrer">
                        <span>مسیریابی</span>
                        <ExternalLinkIcon size={13} />
                      </a>
                    ) : null}
                  </span>
                ) : null}
              </dd>
            </div>
            <div className="sf-info-row">
              <dt>
                <PhoneIcon size={16} />
                <span>تلفن</span>
              </dt>
              <dd>
                {phoneHref ? (
                  <a className="sf-phone-link" href={phoneHref} dir="ltr">
                    {club.phoneNumber}
                  </a>
                ) : (
                  "ثبت نشده"
                )}
              </dd>
            </div>
            <div className="sf-info-row">
              <dt>
                <span>سال تأسیس</span>
              </dt>
              <dd>{club.establishmentYear > 0 ? yearFormatter.format(club.establishmentYear) : "ثبت نشده"}</dd>
            </div>
            <div className="sf-info-row">
              <dt>
                <span>امتیاز کاربران</span>
              </dt>
              <dd>
                {hasRating
                  ? `${formatRating(club.averageRating)} از ۵ · ${formatCount(club.ratingCount)} نظر`
                  : "بدون امتیاز (باشگاه جدید)"}
              </dd>
            </div>
          </dl>

          <div className="sf-map-card">
            <div className="sf-map-visual" aria-hidden="true">
              <span className="sf-map-street sf-map-street-a" />
              <span className="sf-map-street sf-map-street-b" />
              <span className="sf-map-street sf-map-street-c" />
              <span className="sf-map-pin">
                <MapPinIcon size={18} />
              </span>
              <span className="sf-map-city">{club.cityName}</span>
            </div>
            {mapUrl ? (
              <a className="sf-btn sf-btn-secondary sf-map-link" href={mapUrl} target="_blank" rel="noopener noreferrer">
                <MapPinIcon size={16} />
                <span>مشاهده روی نقشه</span>
                <ExternalLinkIcon size={14} />
              </a>
            ) : (
              <span className="sf-muted-text">مختصات مکانی برای این باشگاه ثبت نشده است.</span>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}

import { buildMapUrl, formatCount } from "@/lib/format";
import type { StorefrontClub } from "@/lib/storefront";

const yearFormatter = new Intl.NumberFormat("fa-IR", { useGrouping: false });

type StorefrontAboutProps = { club: StorefrontClub };

export function StorefrontAbout({ club }: StorefrontAboutProps) {
  const mapUrl = buildMapUrl(club.latitude, club.longitude);

  return (
    <aside id="about" className="sf-section sf-aside" aria-labelledby="sf-about-title">
      <h2 id="sf-about-title" className="sf-section-title">
        درباره باشگاه
      </h2>
      <p className="sf-about-text">{club.description ?? "توضیحاتی ثبت نشده است."}</p>

      <dl className="sf-facts">
        <div className="sf-fact">
          <dt>شهر</dt>
          <dd>{club.cityName}</dd>
        </div>
        {club.address ? (
          <div className="sf-fact">
            <dt>آدرس</dt>
            <dd>{club.address}</dd>
          </div>
        ) : null}
        {club.phoneNumber ? (
          <div className="sf-fact">
            <dt>تلفن</dt>
            <dd>
              <a href={`tel:${club.phoneNumber}`} dir="ltr">
                {club.phoneNumber}
              </a>
            </dd>
          </div>
        ) : null}
        {club.establishmentYear > 0 ? (
          <div className="sf-fact">
            <dt>سال تأسیس</dt>
            <dd>{yearFormatter.format(club.establishmentYear)}</dd>
          </div>
        ) : null}
        <div className="sf-fact">
          <dt>نظرات</dt>
          <dd>{formatCount(club.ratingCount)} نظر ثبت‌شده</dd>
        </div>
      </dl>

      {club.tags.length > 0 ? (
        <ul className="sf-chips" aria-label="برچسب‌ها">
          {club.tags.map((tag) => (
            <li key={tag} className="sf-chip">
              {tag}
            </li>
          ))}
        </ul>
      ) : null}

      {mapUrl ? (
        <a className="btn btn-ghost sf-map-link" href={mapUrl} target="_blank" rel="noopener noreferrer">
          مشاهده روی نقشه (در پنجره جدید)
        </a>
      ) : null}
    </aside>
  );
}

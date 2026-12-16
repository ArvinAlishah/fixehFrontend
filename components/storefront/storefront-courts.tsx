import Link from "next/link";
import { formatCount, formatPrice, formatRating, resolveMediaUrl } from "@/lib/format";
import { CourtShelf } from "@/components/storefront/storefront-court-shelf";
import type { StorefrontCourt } from "@/lib/storefront";

const MAX_FEATURES_SHOWN = 3;

type StorefrontCourtsProps = { courts: StorefrontCourt[] };

export function StorefrontCourts({ courts }: StorefrontCourtsProps) {
  return (
    <section id="courts" className="sf-section" aria-labelledby="sf-courts-title">
      <div className="sf-section-head">
        <h2 id="sf-courts-title" className="sf-section-title">
          زمین‌ها
        </h2>
        <span className="sf-count">{formatCount(courts.length)} زمین</span>
      </div>

      {courts.length === 0 ? (
        <p className="sf-empty">هنوز زمینی برای این باشگاه ثبت نشده است.</p>
      ) : (
        <CourtShelf label="زمین‌های باشگاه">
          {courts.map((court) => {
            const imageUrl = resolveMediaUrl(court.imageUrl);
            return (
              <li key={court.id}>
                <Link className="sf-court-card" href={`/courts/${court.id}`}>
                  <div className="sf-court-media">
                    {court.isFeatured ? <span className="sf-court-badge">ویژه</span> : null}
                    {imageUrl ? (
                      <img src={imageUrl} alt={court.name} loading="lazy" />
                    ) : (
                      <span className="sf-court-placeholder" aria-hidden="true">
                        {court.name.charAt(0)}
                      </span>
                    )}
                  </div>
                  <div className="sf-court-body">
                    <h3 className="sf-court-name">{court.name}</h3>
                    <p className="sf-court-price">
                      {formatPrice(court.hourlyRate)}
                      <span>در ساعت</span>
                    </p>
                    {court.ratingCount > 0 ? (
                      <p className="sf-item-meta">
                        امتیاز {formatRating(court.averageRating)} از {formatCount(court.ratingCount)} نظر
                      </p>
                    ) : null}
                    {court.features.length > 0 ? (
                      <ul className="sf-chips" aria-label="امکانات">
                        {court.features.slice(0, MAX_FEATURES_SHOWN).map((feature) => (
                          <li key={feature} className="sf-chip">
                            {feature}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </Link>
              </li>
            );
          })}
        </CourtShelf>
      )}
    </section>
  );
}

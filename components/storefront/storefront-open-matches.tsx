import { formatCount, formatDateTime, formatPrice, parseApiDateTime } from "@/lib/format";
import type { StorefrontOpenMatch } from "@/lib/storefront";

type StorefrontOpenMatchesProps = { matches: StorefrontOpenMatch[] };

function formatPricePerPlayer(price: number | null): string {
  if (price === null) return "قیمت نامشخص";
  if (price === 0) return "رایگان";
  return `${formatPrice(price)} برای هر نفر`;
}

export function StorefrontOpenMatches({ matches }: StorefrontOpenMatchesProps) {
  return (
    <section id="open-matches" className="sf-section" aria-labelledby="sf-matches-title">
      <div className="sf-section-head">
        <h2 id="sf-matches-title" className="sf-section-title">
          بازی‌های باز
        </h2>
        <span className="sf-count">{formatCount(matches.length)} بازی</span>
      </div>

      {matches.length === 0 ? (
        <p className="sf-empty">بازی بازی در این باشگاه برنامه‌ریزی نشده است.</p>
      ) : (
        <ul className="sf-list">
          {matches.map((match) => (
            <li key={match.id} className="sf-list-item">
              <div className="sf-list-body">
                <h3 className="sf-item-title">{match.title}</h3>
                <p className="sf-item-meta">
                  {match.startAt ? formatDateTime(parseApiDateTime(match.startAt)) : "زمان نامشخص"}
                </p>
                <p className="sf-item-meta">
                  {formatPricePerPlayer(match.pricePerPlayer)} · {formatCount(match.freeSpots)} جای خالی
                </p>
                <p className="sf-item-meta">سازنده: {match.creatorName}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

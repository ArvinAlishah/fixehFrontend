import Link from "next/link";
import { formatCount, formatPrice, formatRating } from "@/lib/format";
import { formatMatchDate, type OpenMatch } from "@/lib/matches";

type OpenMatchItemProps = { match: OpenMatch };

export function OpenMatchItem({ match }: OpenMatchItemProps) {
  const location = [match.clubName, match.cityName].filter(Boolean).join(" · ");

  return (
    <article className="panel stack-sm">
      <header className="row between">
        <h3>
          <Link href={`/matches/${match.id}`}>{match.title}</Link>
        </h3>
        <span className="chip">{formatCount(match.freeSpots)} جای خالی</span>
      </header>
      {location ? <p className="muted small">{location}</p> : null}
      <p className="small">{formatMatchDate(match.startAt)}</p>
      <div className="row between">
        <span className="small">
          سازنده: {match.creatorName} (★ {formatRating(match.creatorRating)})
        </span>
        {match.pricePerPlayer !== null ? <span className="price">{formatPrice(match.pricePerPlayer)}</span> : null}
      </div>
    </article>
  );
}

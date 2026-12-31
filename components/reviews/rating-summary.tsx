"use client";

import { formatCount, formatRating } from "@/lib/format";
import { toPersianDigits } from "@/lib/jalali";
import type { RatingHistogram, ReviewSummary } from "@/lib/reviews";
import "./reviews.css";

function StarGlyph({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" className={filled ? "fxr-star is-on" : "fxr-star"}>
      <path
        d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4 6.2 20.5l1.1-6.5L2.6 9.4l6.5-.9L12 2.6z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function StarsRow({ rating, size = 16 }: { rating: number; size?: number }) {
  const rounded = Math.round(rating);
  return (
    <span className="fxr-stars" aria-hidden="true" style={{ fontSize: size }}>
      {[1, 2, 3, 4, 5].map((star) => (
        <StarGlyph key={star} filled={star <= rounded} />
      ))}
    </span>
  );
}

export function RatingSummaryView({ summary }: { summary: ReviewSummary }) {
  const { averageRating, reviewCount, histogram } = summary;
  const hasReviews = reviewCount > 0 && averageRating !== null;
  const maxCount = Math.max(1, histogram["5"], histogram["4"], histogram["3"], histogram["2"], histogram["1"]);

  return (
    <div className="fxr-summary">
      <div className="fxr-summary-score" aria-live="polite">
        <span className="fxr-summary-value">{hasReviews ? formatRating(averageRating) : "—"}</span>
        {hasReviews ? <StarsRow rating={averageRating} size={18} /> : null}
        <span className="fxr-summary-count">
          {reviewCount > 0
            ? `${formatCount(reviewCount)} نظر ثبت‌شده`
            : "هنوز نظری ثبت نشده است"}
        </span>
      </div>
      <ul className="fxr-histogram" aria-label="توزیع امتیازها">
        {(["5", "4", "3", "2", "1"] as const).map((star) => {
          const count = histogram[star as keyof RatingHistogram] ?? 0;
          const percent = reviewCount > 0 ? Math.round((count / Math.max(1, histogramTotalOf(histogram))) * 100) : 0;
          const width = reviewCount > 0 ? Math.round((count / maxCount) * 100) : 0;
          return (
            <li key={star} className="fxr-histogram-row" aria-label={`${toPersianDigits(star)} ستاره: ${formatCount(count)} نظر`}>
              <span className="fxr-histogram-star">{toPersianDigits(star)} ★</span>
              <span className="fxr-histogram-track" aria-hidden="true">
                <span className="fxr-histogram-fill" style={{ width: `${width}%` }} />
              </span>
              <span className="fxr-histogram-count">{toPersianDigits(percent)}٪</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function histogramTotalOf(histogram: RatingHistogram): number {
  return histogram["5"] + histogram["4"] + histogram["3"] + histogram["2"] + histogram["1"];
}

export function RatingBadge({ rating, count }: { rating: number | null | undefined; count: number }) {
  if (!count || rating === null || rating === undefined) {
    return <span className="fxr-badge is-empty">بدون امتیاز</span>;
  }
  return (
    <span className="fxr-badge">
      <StarGlyph filled />
      <span>{formatRating(rating)}</span>
      <span className="fxr-badge-count">({formatCount(count)})</span>
    </span>
  );
}

import { formatCount, resolveMediaUrl } from "@/lib/format";
import type { Review } from "@/lib/types";

const MAX_RATING = 5;

type StorefrontReviewsProps = { reviews: Review[] };

function clampRating(rating: number): number {
  return Math.min(MAX_RATING, Math.max(0, Math.round(rating)));
}

export function StorefrontReviews({ reviews }: StorefrontReviewsProps) {
  return (
    <section id="reviews" className="sf-section" aria-labelledby="sf-reviews-title">
      <div className="sf-section-head">
        <h2 id="sf-reviews-title" className="sf-section-title">
          نظرات
        </h2>
        <span className="sf-count">{formatCount(reviews.length)} نظر</span>
      </div>

      {reviews.length === 0 ? (
        <p className="sf-empty">هنوز نظری ثبت نشده است.</p>
      ) : (
        <ul className="sf-review-list">
          {reviews.map((review, index) => {
            const filled = clampRating(review.rating);
            const avatarUrl = resolveMediaUrl(review.playerAvatarUrl);
            return (
              <li key={`${review.playerName}-${index}`} className="sf-review">
                <div className="sf-review-avatar" aria-hidden="true">
                  {avatarUrl ? <img src={avatarUrl} alt="" /> : review.playerName.charAt(0)}
                </div>
                <div className="sf-review-body">
                  <p className="sf-review-head">
                    <strong>{review.playerName}</strong>
                    <span
                      className="sf-stars"
                      role="img"
                      aria-label={`${formatCount(filled)} از ${formatCount(MAX_RATING)} ستاره`}
                    >
                      <span aria-hidden="true">
                        {"★".repeat(filled)}
                        {"☆".repeat(MAX_RATING - filled)}
                      </span>
                    </span>
                  </p>
                  {review.comment ? <p className="sf-review-comment">{review.comment}</p> : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

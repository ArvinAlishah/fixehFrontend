"use client";

import { useState } from "react";
import { formatCount, formatRating, resolveMediaUrl } from "@/lib/format";
import type { Review } from "@/lib/types";
import { SmartImage } from "./storefront-image";
import { MessageIcon, StarIcon } from "./storefront-icons";

const INITIAL_REVIEWS = 4;

function Stars({ rating }: { rating: number }) {
  const rounded = Math.max(1, Math.min(5, Math.round(rating)));
  return (
    <span className="sf-review-stars" aria-label={`امتیاز ${formatRating(rating)} از ۵`}>
      {Array.from({ length: 5 }, (_, index) => (
        <StarIcon key={index} size={14} filled={index < rounded} />
      ))}
    </span>
  );
}

type StorefrontReviewsProps = { reviews: Review[] };

export function StorefrontReviews({ reviews }: StorefrontReviewsProps) {
  const [showAll, setShowAll] = useState(false);

  if (reviews.length === 0) {
    return (
      <section id="reviews" className="sf-section sf-anchor" aria-labelledby="sf-reviews-title">
        <div className="sf-section-head">
          <div>
            <p className="sf-section-eyebrow">تجربه بازیکنان</p>
            <h2 id="sf-reviews-title" className="sf-section-title">نظرات کاربران</h2>
          </div>
        </div>
        <p className="sf-muted-text">هنوز نظری برای این باشگاه ثبت نشده است.</p>
      </section>
    );
  }

  const average = reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length;
  const visible = showAll ? reviews : reviews.slice(0, INITIAL_REVIEWS);
  const remaining = reviews.length - visible.length;

  return (
    <section id="reviews" className="sf-section sf-anchor" aria-labelledby="sf-reviews-title">
      <div className="sf-section-head">
        <div>
          <p className="sf-section-eyebrow">تجربه بازیکنان</p>
          <h2 id="sf-reviews-title" className="sf-section-title">نظرات کاربران</h2>
        </div>
        <div className="sf-review-summary">
          <strong>{formatRating(average)}</strong>
          <Stars rating={average} />
          <span>({formatCount(reviews.length)} نظر)</span>
        </div>
      </div>

      <ul className="sf-review-grid">
        {visible.map((review, index) => {
          const avatarUrl = resolveMediaUrl(review.playerAvatarUrl);
          return (
            <li key={`${review.playerName}-${index}`}>
              <article className="sf-review-card">
                <div className="sf-review-head">
                  <div className="sf-review-author">
                    <SmartImage
                      src={avatarUrl}
                      alt={review.playerName}
                      className="sf-avatar"
                      fallbackLabel={review.playerName.charAt(0)}
                    />
                    <div>
                      <strong>{review.playerName}</strong>
                      <Stars rating={review.rating} />
                    </div>
                  </div>
                  <MessageIcon size={16} />
                </div>
                <p className="sf-review-text">{review.comment?.trim() || "این کاربر امتیاز داد و متنی ثبت نکرد."}</p>
              </article>
            </li>
          );
        })}
      </ul>

      {remaining > 0 ? (
        <div className="sf-section-more">
          <button type="button" className="sf-btn sf-btn-ghost" onClick={() => setShowAll(true)}>
            نمایش همه نظرات ({formatCount(reviews.length)})
          </button>
        </div>
      ) : null}
    </section>
  );
}

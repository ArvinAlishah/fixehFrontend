"use client";

import { useRef, useState } from "react";
import useSWR from "swr";
import { RatingSummaryView } from "@/components/reviews/rating-summary";
import { ReviewForm } from "@/components/reviews/review-form";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { formatJalaliDate } from "@/lib/jalali";
import {
  normalizeReviewList,
  normalizeReviewSummary,
  type PublicReview,
  type ReviewListResult,
  type ReviewSummary,
  type ReviewTargetType,
} from "@/lib/reviews";
import "./reviews.css";

type ReviewsSectionProps = {
  targetType: ReviewTargetType;
  targetId: number;
  targetName?: string;
  initialSummary?: ReviewSummary;
  initialList?: ReviewListResult;
  pageSize?: number;
  headingLevel?: "h2" | "h3";
  /** فرم به‌جای ته صفحه، در پنجره (موبایل: برگه پایین) باز می‌شود. */
  formInDialog?: boolean;
};

function ReviewItem({ review }: { review: PublicReview }) {
  const initial = (review.authorName || "ک").trim().charAt(0);
  return (
    <li className="fxr-item">
      <div className="fxr-item-avatar" aria-hidden="true">
        {initial}
      </div>
      <div className="fxr-item-body">
        <div className="fxr-item-head">
          <span className="fxr-item-name">{review.authorName}</span>
          <span className="fxr-item-stars" aria-label={`امتیاز ${review.rating} از ۵`}>
            {"★".repeat(Math.max(1, Math.min(5, review.rating)))}
            <span className="fxr-item-stars-off" aria-hidden="true">
              {"★".repeat(5 - Math.max(1, Math.min(5, review.rating)))}
            </span>
          </span>
        </div>
        {review.createdAt ? (
          <time className="fxr-item-date" dateTime={review.createdAt}>
            {formatJalaliDate(review.createdAt.slice(0, 10))}
          </time>
        ) : null}
        {review.comment ? <p className="fxr-item-comment">{review.comment}</p> : null}
      </div>
    </li>
  );
}

export function ReviewsSection({
  targetType,
  targetId,
  targetName,
  initialSummary,
  initialList,
  pageSize = 10,
  headingLevel = "h2",
  formInDialog = false,
}: ReviewsSectionProps) {
  const [page, setPage] = useState(1);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const summaryKey = proxyPath(`reviews/summary?targetType=${targetType}&targetId=${targetId}`);
  const listKey = proxyPath(
    `reviews?targetType=${targetType}&targetId=${targetId}&page=${page}&pageSize=${pageSize}`,
  );

  const { data: summaryData, mutate: mutateSummary } = useSWR<ReviewSummary>(
    summaryKey,
    apiFetcher,
    {
      fallbackData: initialSummary,
      revalidateOnFocus: false,
      shouldRetryOnError: false,
    },
  );
  const { data: listData, mutate: mutateList } = useSWR<ReviewListResult>(
    listKey,
    apiFetcher,
    {
      fallbackData: page === 1 ? initialList : undefined,
      revalidateOnFocus: false,
      shouldRetryOnError: false,
    },
  );

  const summary = normalizeReviewSummary(summaryData ?? initialSummary);
  const list = normalizeReviewList(listData ?? (page === 1 ? initialList : undefined));
  const totalPages = Math.max(1, Math.ceil(list.total / Math.max(1, list.pageSize || pageSize)));
  const Heading = headingLevel === "h3" ? "h3" : "h2";

  function handleSubmitted() {
    void mutateSummary();
    void mutateList();
  }

  return (
    <section className="fxr-section" aria-label="نظرات و امتیازها">
      <div className="fxr-head">
        <Heading className="fxr-heading">نظرات و امتیازها</Heading>
        <p className="fxr-sub">امتیاز واقعی کاربران پس از تأیید مدیر نمایش داده می‌شود.</p>
      </div>

      <RatingSummaryView summary={summary} />

      <div className="fxr-grid">
        <div className="fxr-list-col">
          <h3 className="fxr-list-title">نظرات کاربران</h3>
          {list.items.length === 0 ? (
            <p className="fxr-empty">هنوز نظر تأییدشده‌ای ثبت نشده است. اولین نفری باشید که تجربه خود را می‌نویسد.</p>
          ) : (
            <ul className="fxr-list">
              {list.items.map((review) => (
                <ReviewItem key={`${review.id}-${review.createdAt ?? ""}`} review={review} />
              ))}
            </ul>
          )}
          {totalPages > 1 ? (
            <div className="fxr-pager">
              <button
                type="button"
                className="fxr-pager-btn"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                قبلی
              </button>
              <span className="fxr-pager-label">
                صفحه {page} از {totalPages}
              </span>
              <button
                type="button"
                className="fxr-pager-btn"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              >
                بعدی
              </button>
            </div>
          ) : null}
        </div>

        {formInDialog ? (
          <>
            <button type="button" className="fxr-write" onClick={() => dialogRef.current?.showModal()}>
              نوشتن نظر
            </button>
            <dialog ref={dialogRef} className="fxr-dialog" aria-label="نوشتن نظر">
              <button type="button" className="fxr-dialog-close" onClick={() => dialogRef.current?.close()}>
                بستن
              </button>
              <ReviewForm
                targetType={targetType}
                targetId={targetId}
                targetName={targetName}
                onSubmitted={handleSubmitted}
                onDone={() => dialogRef.current?.close()}
              />
            </dialog>
          </>
        ) : (
          <ReviewForm
            targetType={targetType}
            targetId={targetId}
            targetName={targetName}
            onSubmitted={handleSubmitted}
          />
        )}
      </div>
    </section>
  );
}

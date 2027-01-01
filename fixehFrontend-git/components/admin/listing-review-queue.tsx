"use client";

import { useState } from "react";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import type { AdminFeedback, ListingReviewItem } from "@/lib/admin";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { formatCount, formatPrice, resolveMediaUrl } from "@/lib/format";

export function ListingReviewQueue() {
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<AdminFeedback | null>(null);

  const { data: listings, error, isLoading, mutate } = useSWR<ListingReviewItem[]>(
    proxyPath("listings/review-queue"),
    apiFetcher,
  );

  const finishAction = async (listingId: number, path: string, body: unknown, successText: string) => {
    setPendingId(listingId);
    setFeedback(null);
    try {
      await apiMutate(path, body);
      await mutate();
      setFeedback({ tone: "success", text: successText });
      setRejectingId(null);
      setReason("");
    } catch (caught) {
      setFeedback({ tone: "error", text: errorMessage(caught) });
    } finally {
      setPendingId(null);
    }
  };

  const approve = (listing: ListingReviewItem) =>
    finishAction(listing.id, `listings/${listing.id}/approve`, undefined, `آگهی «${listing.title}» منتشر شد.`);

  const reject = (listing: ListingReviewItem) => {
    const reasonText = reason.trim();
    if (reasonText === "") {
      setFeedback({ tone: "error", text: "برای رد آگهی، دلیل آن را وارد کنید." });
      return;
    }
    return finishAction(
      listing.id,
      `listings/${listing.id}/reject`,
      { reason: reasonText },
      `آگهی «${listing.title}» رد شد.`,
    );
  };

  return (
    <div className="admin-page">
      {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}
      {error ? <Notice tone="error">{errorMessage(error)}</Notice> : null}
      {isLoading ? <p className="admin-empty" role="status">در حال دریافت آگهی‌ها…</p> : null}

      {listings && listings.length === 0 ? <p className="admin-empty">آگهی در انتظار بررسی وجود ندارد.</p> : null}

      {listings && listings.length > 0 ? (
        <>
          <p className="admin-row-meta">{formatCount(listings.length)} آگهی در انتظار بررسی</p>
          <ul className="admin-list">
            {listings.map((listing) => {
              const imageUrl = resolveMediaUrl(listing.mainImageUrl);
              const isPending = pendingId === listing.id;
              const isRejecting = rejectingId === listing.id;
              return (
                <li key={listing.id} className="admin-row">
                  {imageUrl ? <img className="admin-thumb" src={imageUrl} alt="" /> : null}
                  <div className="admin-row-main">
                    <h2 className="admin-row-title">{listing.title}</h2>
                    <p className="admin-row-meta">{listing.cityName}</p>
                    <p className="admin-row-meta">
                      {listing.isNegotiable ? "قیمت توافقی" : formatPrice(listing.price)}
                    </p>
                  </div>

                  {isRejecting ? (
                    <div className="admin-reject-form">
                      <div className="field">
                        <label htmlFor={`listing-reason-${listing.id}`}>دلیل رد</label>
                        <textarea
                          id={`listing-reason-${listing.id}`}
                          className="admin-textarea"
                          value={reason}
                          onChange={(event) => setReason(event.target.value)}
                        />
                      </div>
                      <div className="admin-row-actions">
                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={() => reject(listing)}
                          disabled={isPending}
                        >
                          ثبت رد
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => {
                            setRejectingId(null);
                            setReason("");
                          }}
                        >
                          انصراف
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="admin-row-actions">
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => approve(listing)}
                        disabled={isPending}
                      >
                        تأیید و انتشار
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => {
                          setRejectingId(listing.id);
                          setReason("");
                        }}
                        disabled={isPending}
                      >
                        رد
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
    </div>
  );
}

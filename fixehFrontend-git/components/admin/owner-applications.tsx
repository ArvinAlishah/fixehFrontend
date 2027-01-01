"use client";

import { useState } from "react";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { formatCount } from "@/lib/format";
import type { AdminFeedback, RentalOwnerApplication } from "@/lib/admin";
import type { Paged } from "@/lib/types";

const PAGE_SIZE = 50;

const VERIFICATION_FILTERS = [
  { verified: false, label: "در انتظار تأیید" },
  { verified: true, label: "تأییدشده" },
] as const;

export function OwnerApplications() {
  const [verified, setVerified] = useState(false);
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<AdminFeedback | null>(null);

  const listKey = proxyPath(`admin/rental-owners?verified=${verified}&page=1&pageSize=${PAGE_SIZE}`);
  const { data, error, isLoading, mutate } = useSWR<Paged<RentalOwnerApplication>>(listKey, apiFetcher);

  const runAction = async (owner: RentalOwnerApplication) => {
    const action = owner.isVerified ? "revoke" : "approve";
    if (action === "revoke" && !window.confirm(`دسترسی ${owner.businessName} لغو شود؟`)) return;

    setPendingId(owner.id);
    setFeedback(null);
    try {
      await apiMutate(`admin/rental-owners/${owner.id}/${action}`);
      await mutate();
      setFeedback({
        tone: "success",
        text: action === "approve" ? `درخواست ${owner.businessName} تأیید شد.` : `دسترسی ${owner.businessName} لغو شد.`,
      });
    } catch (caught) {
      setFeedback({ tone: "error", text: errorMessage(caught) });
    } finally {
      setPendingId(null);
    }
  };

  return (
    <div className="admin-page">
      <div className="admin-toolbar">
        <div className="admin-row-actions" role="group" aria-label="فیلتر وضعیت">
          {VERIFICATION_FILTERS.map((filter) => (
            <button
              key={filter.label}
              type="button"
              className={verified === filter.verified ? "btn btn-primary" : "btn btn-ghost"}
              aria-pressed={verified === filter.verified}
              onClick={() => setVerified(filter.verified)}
            >
              {filter.label}
            </button>
          ))}
        </div>
        {data ? <span className="admin-row-meta">{formatCount(data.total)} مورد</span> : null}
      </div>

      {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}
      {error ? <Notice tone="error">{errorMessage(error)}</Notice> : null}
      {isLoading ? <p className="admin-empty" role="status">در حال دریافت درخواست‌ها…</p> : null}

      {data && data.items.length === 0 ? <p className="admin-empty">موردی در این بخش نیست.</p> : null}

      {data && data.items.length > 0 ? (
        <ul className="admin-list">
          {data.items.map((owner) => (
            <li key={owner.id} className="admin-row">
              <div className="admin-row-main">
                <h2 className="admin-row-title">{owner.businessName}</h2>
                <p className="admin-row-meta">
                  مالک: {owner.ownerName} · موبایل:{" "}
                  <span dir="ltr">{owner.mobile}</span>
                </p>
                <p className="admin-row-meta">
                  تماس باشگاه: <span dir="ltr">{owner.contactNumber}</span>
                </p>
              </div>
              <div className="admin-row-actions">
                <button
                  type="button"
                  className={owner.isVerified ? "btn btn-danger" : "btn btn-primary"}
                  onClick={() => runAction(owner)}
                  disabled={pendingId === owner.id}
                >
                  {owner.isVerified ? "لغو دسترسی" : "تأیید درخواست"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

"use client";

import { useState } from "react";
import useSWR from "swr";
import { useToast } from "@/components/toast/toast-provider";
import { EmptyState } from "@/components/ui/state-views";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { formatDateTime, parseApiDateTime } from "@/lib/format";
import { toPersianDigits } from "@/lib/jalali";
import { normalizeReviewList, normalizePublicReview, reviewStatusLabel, type PublicReview } from "@/lib/reviews";
import { Pager, QueryState } from "./admin-ui";
import { toQuery } from "./admin-data";
import "./phase2-admin.css";

const PAGE_SIZE = 20;

type ReviewTargetType = "Club" | "Court";

function reviewTargetType(item: PublicReview): ReviewTargetType {
  return String(item.targetType ?? "").toLowerCase() === "court" ? "Court" : "Club";
}

function statusTone(status: string | null | undefined): string {
  const value = (status ?? "").toLowerCase();
  if (value === "approved" || value === "2" || value === "accepted") return "badge-success";
  if (value === "rejected" || value === "3" || value === "declined") return "badge-danger";
  return "badge-warning";
}

export function ReviewsAdmin({ canManage = true }: { canManage?: boolean }) {
  const toast = useToast();
  const [targetType, setTargetType] = useState("");
  const [targetId, setTargetId] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const key = proxyPath(
    `admin/reviews${toQuery({
      targetType,
      targetId: targetId.trim(),
      status,
      page,
      pageSize: PAGE_SIZE,
    })}`,
  );
  const { data, error, isLoading, mutate } = useSWR<unknown>(key, apiFetcher, { revalidateOnFocus: false });
  const list = normalizeReviewList(data);
  const hasFilters = Boolean(targetType || targetId.trim() || status || page > 1);

  async function moderate(item: PublicReview, action: "approve" | "reject" | "delete") {
    if (!canManage) return;
    const type = reviewTargetType(item);
    const path = action === "delete"
      ? `admin/reviews/${type}/${item.id}`
      : `admin/reviews/${type}/${item.id}/${action}`;
    const confirmed = action === "delete"
      ? window.confirm("این نظر برای همیشه حذف شود؟")
      : action === "reject"
        ? window.confirm("این نظر رد شود و در سایت نمایش داده نشود؟")
        : true;
    if (!confirmed) return;
    const itemKey = `${type}-${item.id}-${action}`;
    setBusyKey(itemKey);
    setActionError(null);
    try {
      await apiMutate(path, undefined, action === "delete" ? "DELETE" : "POST");
      toast.success(action === "approve" ? "نظر تأیید شد." : action === "reject" ? "نظر رد شد." : "نظر حذف شد.");
      await mutate();
    } catch (caught) {
      setActionError(errorMessage(caught));
    } finally {
      setBusyKey(null);
    }
  }

  function clearFilters() {
    setTargetType("");
    setTargetId("");
    setStatus("");
    setPage(1);
  }

  return (
    <div className="p2-admin">
      <div className="p2-admin-head">
        <div>
          <h2>نظرات و امتیازها</h2>
          <p>نظرهای ثبت‌شده با وضعیت «در انتظار تأیید» تا زمان تأیید مدیر در سایت نمایش داده نمی‌شوند.</p>
        </div>
        {hasFilters ? (
          <button type="button" className="p2-btn p2-btn-ghost" onClick={clearFilters}>پاک کردن فیلترها</button>
        ) : null}
      </div>

      <div className="p2-card">
        <div className="p2-grid">
          <div className="p2-field">
            <label htmlFor="rev-filter-target-type">نوع هدف</label>
            <select
              id="rev-filter-target-type"
              className="p2-select"
              value={targetType}
              onChange={(event) => { setTargetType(event.target.value); setPage(1); }}
            >
              <option value="">همه</option>
              <option value="Club">باشگاه</option>
              <option value="Court">زمین</option>
            </select>
          </div>
          <div className="p2-field">
            <label htmlFor="rev-filter-target-id">شناسه هدف</label>
            <input
              id="rev-filter-target-id"
              className="p2-input"
              inputMode="numeric"
              dir="ltr"
              value={targetId}
              placeholder="مثلاً 12"
              onChange={(event) => { setTargetId(event.target.value.replace(/[^\d]/g, "")); setPage(1); }}
            />
          </div>
          <div className="p2-field">
            <label htmlFor="rev-filter-status">وضعیت</label>
            <select
              id="rev-filter-status"
              className="p2-select"
              value={status}
              onChange={(event) => { setStatus(event.target.value); setPage(1); }}
            >
              <option value="">همه</option>
              <option value="Pending">در انتظار تأیید</option>
              <option value="Approved">تأییدشده</option>
              <option value="Rejected">ردشده</option>
            </select>
          </div>
        </div>
      </div>

      {actionError ? <div className="adm-form-error" role="alert">{actionError}</div> : null}
      {!canManage ? <div className="adm-note" role="status">شما در حالت مشاهده نظرات هستید.</div> : null}

      <QueryState isLoading={isLoading} error={error} onRetry={() => void mutate()}>
        {list.items.length === 0 ? (
          <EmptyState
            title={hasFilters ? "نظری با این فیلترها پیدا نشد" : "هنوز نظری ثبت نشده است"}
            description="نظرهای مهمان پس از ثبت با وضعیت در انتظار تأیید در این فهرست دیده می‌شوند."
          />
        ) : (
          <ul className="p2-list">
            {list.items.map((raw, index) => {
              const item = normalizePublicReview(raw);
              if (!item) return null;
              const type = reviewTargetType(item);
              return (
                <li key={`${item.id}-${index}`} className="p2-list-item" style={{ alignItems: "flex-start" }}>
                  <div className="p2-list-item-main">
                    <div className="p2-chip-row">
                      <strong>{item.authorName}</strong>
                      <span className={`badge ${statusTone(item.status)}`}>{reviewStatusLabel(item.status)}</span>
                      <span className="p2-badge">{type === "Club" ? "باشگاه" : "زمین"} #{toPersianDigits(item.targetId ?? "—")}</span>
                      <span className="p2-badge" aria-label={`امتیاز ${toPersianDigits(item.rating)} از ۵`}>
                        {"★".repeat(item.rating)}
                        {"☆".repeat(Math.max(0, 5 - item.rating))}
                      </span>
                    </div>
                    <span style={{ whiteSpace: "pre-wrap", color: "var(--text-primary)", fontSize: "0.84rem", lineHeight: 1.9 }}>
                      {item.comment || "بدون متن نظر"}
                    </span>
                    <span>
                      شناسه نظر: {toPersianDigits(item.id)}
                      {item.createdAt ? ` · ${formatDateTime(parseApiDateTime(item.createdAt))}` : ""}
                    </span>
                  </div>
                  {canManage ? (
                    <div className="p2-actions">
                      <button
                        type="button"
                        className="p2-btn"
                        disabled={busyKey !== null}
                        onClick={() => void moderate(item, "approve")}
                      >
                        {busyKey === `${type}-${item.id}-approve` ? "در حال تأیید…" : "تأیید"}
                      </button>
                      <button
                        type="button"
                        className="p2-btn p2-btn-ghost"
                        disabled={busyKey !== null}
                        onClick={() => void moderate(item, "reject")}
                      >
                        رد
                      </button>
                      <button
                        type="button"
                        className="p2-btn p2-btn-danger"
                        disabled={busyKey !== null}
                        onClick={() => void moderate(item, "delete")}
                      >
                        حذف
                      </button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
        {list.items.length > 0 ? (
          <Pager page={list.page} pageSize={list.pageSize} total={list.total} onPage={setPage} />
        ) : null}
      </QueryState>
    </div>
  );
}

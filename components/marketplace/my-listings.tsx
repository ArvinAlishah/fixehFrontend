"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR, { mutate } from "swr";
import { ListingForm } from "@/components/marketplace/listing-form";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate } from "@/lib/fetcher";
import { formatCount, formatDateTime, formatPrice, parseApiDateTime, resolveMediaUrl } from "@/lib/format";
import {
  LISTING_TYPE_OPTIONS,
  ListingStatus,
  listingStatusMeta,
  sellerKeys,
  isSellerKey,
  type SellerListingCard,
  type SellerListingDetail,
} from "@/lib/marketplace-seller";
import "./marketplace-seller.css";

function typeLabel(type: number): string {
  return LISTING_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? "آگهی";
}

function refreshMine(): Promise<unknown> {
  // همه‌ی کلیدهای listings (لیست من + جزئیات هر آگهی) تازه می‌شوند
  return mutate(isSellerKey);
}

function MyListingRow({ card }: { card: SellerListingCard }) {
  const [isEditing, setIsEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const detail = useSWR<SellerListingDetail>(sellerKeys.detail(card.id), apiFetcher);

  const status = detail.data?.status;
  const meta = status !== undefined ? listingStatusMeta(status) : null;

  async function submitForReview() {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await apiMutate(`listings/${card.id}/submit`, {});
      setMessage("آگهی برای بررسی ارسال شد.");
      await refreshMine();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  async function withdraw() {
    if (!window.confirm(`آگهی «${card.title}» حذف شود؟ این کار قابل بازگشت نیست.`)) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await apiMutate(`listings/${card.id}`, undefined, "DELETE");
      await refreshMine();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  function startEdit() {
    setError(null);
    setMessage(null);
    if (status === ListingStatus.Published || status === ListingStatus.Reserved) {
      const confirmed = window.confirm(
        "ویرایش آگهی منتشرشده به‌صورت درخواست تغییر ثبت می‌شود و پس از تأیید مدیریت اعمال خواهد شد. ادامه می‌دهید؟",
      );
      if (!confirmed) return;
    }
    setIsEditing(true);
  }

  const imageUrl = resolveMediaUrl(card.mainImageUrl);
  const canEdit = status !== undefined && status !== ListingStatus.Sold && status !== ListingStatus.Expired;
  const canSubmit = status === ListingStatus.Draft || status === ListingStatus.Rejected;
  const canWithdraw =
    status !== undefined &&
    status !== ListingStatus.Reserved &&
    status !== ListingStatus.Sold &&
    status !== ListingStatus.Expired;

  return (
    <li className="seller-item">
      <div className="seller-item-head">
        <div className="seller-item-info">
          <span className="seller-item-thumb" aria-hidden="true">
            {imageUrl ? <img src={imageUrl} alt="" /> : card.title.charAt(0)}
          </span>
          <span className="seller-item-title">
            <Link href={`/marketplace/${card.id}`}>{card.title}</Link>
            <span className="muted small">
              {typeLabel(card.type)} — {card.cityName}
            </span>
          </span>
        </div>
        {meta ? <span className={`badge badge-${meta.tone}`}>{meta.label}</span> : <span className="muted small">…</span>}
      </div>

      <div className="seller-item-meta">
        <span className="price">
          {formatPrice(card.price)}
          {card.isNegotiable ? <span className="muted small"> (قابل مذاکره)</span> : null}
        </span>
        {card.publishedAt ? (
          <span className="muted small">تاریخ انتشار: {formatDateTime(parseApiDateTime(card.publishedAt))}</span>
        ) : null}
      </div>

      {status === ListingStatus.Rejected ? (
        <p className="muted small">
          این آگهی توسط مدیریت رد شده است. اطلاعات آن را اصلاح کنید و دوباره برای بررسی ارسال کنید.
        </p>
      ) : null}
      {status === ListingStatus.PendingReview ? (
        <p className="muted small">آگهی در صف بررسی مدیریت است و پس از تأیید منتشر می‌شود.</p>
      ) : null}
      {status === ListingStatus.Reserved ? (
        <p className="muted small">این آگهی رزرو شده است و تا پایان رزرو قابل حذف نیست.</p>
      ) : null}

      {message ? <Notice tone="success">{message}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      {detail.error ? <Notice tone="error">{errorMessage(detail.error)}</Notice> : null}

      {isEditing ? (
        detail.data ? (
          <ListingForm
            initial={detail.data}
            onSaved={async (savedMessage) => {
              setIsEditing(false);
              setMessage(savedMessage);
              await refreshMine();
            }}
          />
        ) : (
          <p className="muted" role="status">در حال بارگذاری اطلاعات آگهی…</p>
        )
      ) : (
        <div className="seller-item-actions">
          {canEdit ? (
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={startEdit}>
              ویرایش
            </button>
          ) : null}
          {canSubmit ? (
            <button type="button" className="btn btn-primary" disabled={busy} onClick={submitForReview}>
              ارسال برای بررسی
            </button>
          ) : null}
          {canWithdraw ? (
            <button type="button" className="btn btn-danger" disabled={busy} onClick={withdraw}>
              حذف آگهی
            </button>
          ) : null}
        </div>
      )}
    </li>
  );
}

export function MyListings() {
  const { data, error, isLoading } = useSWR<SellerListingCard[]>(sellerKeys.mine, apiFetcher);

  if (isLoading) return <p className="muted" role="status">در حال بارگذاری…</p>;
  if (error) return <Notice tone="error">{errorMessage(error)}</Notice>;
  if (!data) return null;

  if (data.length === 0) {
    return (
      <section className="panel stack-sm" aria-labelledby="my-listings-empty">
        <h2 id="my-listings-empty" className="h3">هنوز آگهی ندارید</h2>
        <p className="muted">
          زمین، باشگاه یا سهم خود را در بازار پدل به فروش بگذارید. ثبت آگهی نیازمند تأیید هویت است.
        </p>
        <div className="row">
          <Link className="btn btn-primary" href="/marketplace/new">ثبت آگهی جدید</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="stack" aria-labelledby="my-listings-title">
      <div className="seller-item-head">
        <h2 id="my-listings-title" className="h3">آگهی‌های من ({formatCount(data.length)})</h2>
        <Link className="btn btn-ghost" href="/marketplace/new">ثبت آگهی جدید</Link>
      </div>
      <ul className="seller-list">
        {data.map((card) => (
          <MyListingRow key={card.id} card={card} />
        ))}
      </ul>
    </section>
  );
}

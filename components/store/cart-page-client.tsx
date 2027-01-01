"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Notice } from "@/components/notice";
import {
  clearCart,
  fetchServerCart,
  groupCartByClub,
  mergeGuestCart,
  notifyCartChanged,
  removeCartItem,
  removeServerCartItem,
  updateCartQuantity,
  useCart,
  useCartWarnings,
  type CartItem,
  type CourtCartItem,
  type ProductCartItem,
  type ServerCart,
} from "@/lib/cart";
import { errorMessage } from "@/lib/errors";
import { formatCount, formatPrice, resolveMediaUrl } from "@/lib/format";
import { formatJalaliDate, toPersianDigits } from "@/lib/jalali";
import "./cart-page-client.css";

type Feedback = { tone: "success" | "error"; text: string } | null;

function courtDurationLabel(item: CourtCartItem): string | null {
  const start = item.startTime.split(":").map((part) => Number(part));
  const end = item.endTime.split(":").map((part) => Number(part));
  if (start.length !== 2 || end.length !== 2) return null;
  const [startHour, startMinute] = start;
  const [endHour, endMinute] = end;
  if (![startHour, startMinute, endHour, endMinute].every(Number.isFinite)) return null;
  const minutes = endHour * 60 + endMinute - (startHour * 60 + startMinute);
  if (!(minutes > 0)) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours > 0 && rest > 0) return `${toPersianDigits(hours)} ساعت و ${toPersianDigits(rest)} دقیقه`;
  if (hours > 0) return `${toPersianDigits(hours)} ساعت`;
  return `${toPersianDigits(rest)} دقیقه`;
}

export function CartPageClient({ isSignedIn }: { isSignedIn: boolean }) {
  const localCart = useCart();
  const localWarnings = useCartWarnings();
  const [serverCart, setServerCart] = useState<ServerCart | null>(null);
  const [serverLoading, setServerLoading] = useState(isSignedIn);
  const [serverError, setServerError] = useState<string | null>(null);
  const [mergeWarnings, setMergeWarnings] = useState<string[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [failedImages, setFailedImages] = useState<ReadonlySet<string>>(new Set());
  const [confirmingClear, setConfirmingClear] = useState(false);

  const refreshServerCart = useCallback(async () => {
    const fresh = await fetchServerCart();
    setServerCart(fresh);
    setServerError(null);
    notifyCartChanged();
  }, []);

  useEffect(() => {
    if (!isSignedIn) return;
    let active = true;
    setServerLoading(true);
    void (async () => {
      try {
        const mergeResult = await mergeGuestCart();
        if (!active) return;
        setMergeWarnings(mergeResult.warnings);
        await refreshServerCart();
      } catch (caught) {
        // merge clears the local cart only on success, so on failure it is preserved
        if (active) setServerError(errorMessage(caught));
      } finally {
        if (active) setServerLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [isSignedIn, refreshServerCart]);

  const activeItems = useMemo(() => {
    if (!isSignedIn) return localCart.items;
    if (serverLoading) return [];
    return serverCart?.items ?? localCart.items;
  }, [isSignedIn, localCart.items, serverCart, serverLoading]);

  const courtItems = useMemo(() => activeItems.filter((item): item is CourtCartItem => item.kind === "court"), [activeItems]);
  const productItems = useMemo(() => activeItems.filter((item): item is ProductCartItem => item.kind === "product"), [activeItems]);
  const groups = useMemo(() => groupCartByClub(activeItems), [activeItems]);

  const subtotal = useMemo(() => {
    if (isSignedIn && serverCart && !serverError) return serverCart.subtotal;
    return activeItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  }, [activeItems, isSignedIn, serverCart, serverError]);

  const clubIdSet = useMemo(
    () => new Set(activeItems.filter((item) => item.clubId !== null && item.clubId > 0).map((item) => item.clubId as number)),
    [activeItems],
  );
  const mixedSellerConflict = clubIdSet.size > 1;

  const allWarnings = useMemo(() => {
    const seen = new Set<string>();
    const merged: string[] = [];
    for (const warning of [...localWarnings, ...mergeWarnings, ...(serverCart?.warnings ?? [])]) {
      if (!warning || seen.has(warning)) continue;
      seen.add(warning);
      merged.push(warning);
    }
    return merged;
  }, [localWarnings, mergeWarnings, serverCart]);

  const busy = busyKey !== null;

  function noteFailedImage(key: string) {
    setFailedImages((previous) => {
      const next = new Set(previous);
      next.add(key);
      return next;
    });
  }

  function handleRemove(item: CartItem) {
    setBusyKey(item.key);
    setFeedback(null);
    void (async () => {
      try {
        if (isSignedIn) {
          await removeServerCartItem(item);
          await refreshServerCart();
        } else {
          removeCartItem(item.key);
        }
      } catch (caught) {
        setFeedback({ tone: "error", text: errorMessage(caught) });
      } finally {
        setBusyKey(null);
      }
    })();
  }

  function handleQuantity(item: ProductCartItem, nextQuantity: number) {
    updateCartQuantity(item.key, nextQuantity);
  }

  function handleClearLocal() {
    clearCart();
    setConfirmingClear(false);
    setFeedback(null);
  }

  const itemCount = activeItems.reduce((sum, item) => sum + item.quantity, 0);

  if (serverLoading) {
    return (
      <div className="cpc" aria-busy="true" aria-live="polite">
        <div className="cpc-skeleton-list">
          <span className="cpc-skeleton cpc-skeleton-title" />
          <span className="cpc-skeleton cpc-skeleton-row" />
          <span className="cpc-skeleton cpc-skeleton-row" />
        </div>
      </div>
    );
  }

  if (activeItems.length === 0) {
    return (
      <div className="cpc">
        {serverError ? (
          <Notice tone="error">
            <p>{serverError}</p>
            <p className="cpc-muted">سبد محلی شما حفظ شده است؛ بعداً دوباره تلاش کنید.</p>
          </Notice>
        ) : null}
        {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}
        <div className="cpc-empty">
          <p className="cpc-empty-title">سبد خرید شما خالی است</p>
          <p className="cpc-muted">برای شروع، یک زمین رزرو کنید یا از غرفه‌های باشگاه‌ها خرید کنید.</p>
          <Link href="/clubs" className="cpc-primary-btn">
            مشاهده باشگاه‌ها
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="cpc">
      {serverError ? <Notice tone="error">{serverError}</Notice> : null}
      {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}
      {allWarnings.map((warning) => (
        <Notice key={warning} tone="info">
          {warning}
        </Notice>
      ))}
      {mixedSellerConflict ? (
        <Notice tone="error">
          اقلام سبد خرید از بیش از یک باشگاه هستند. برای ادامه، فقط اقلام یک باشگاه (به‌همراه محصولات فیکسه) را در سبد نگه دارید.
        </Notice>
      ) : null}

      {courtItems.length > 0 ? (
        <section className="cpc-section" aria-labelledby="cpc-court-heading">
          <h2 id="cpc-court-heading" className="cpc-section-title">
            رزرو زمین‌ها
          </h2>
          <ul className="cpc-item-list">
            {courtItems.map((item) => {
              const duration = courtDurationLabel(item);
              return (
                <li key={item.key} className="cpc-item">
                  <div className="cpc-item-body">
                    <div className="cpc-item-head">
                      <span className="cpc-item-title">{item.courtName}</span>
                      <span className="cpc-item-price">{formatPrice(item.unitPrice)}</span>
                    </div>
                    <p className="cpc-item-sub">
                      {item.clubName}
                      {item.cityName ? ` — ${item.cityName}` : ""}
                    </p>
                    <p className="cpc-item-sub">
                      {formatJalaliDate(item.date)} — {item.timeLabel ?? `${toPersianDigits(item.startTime)} تا ${toPersianDigits(item.endTime)}`}
                      {duration ? ` (${duration})` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="cpc-remove-btn"
                    onClick={() => handleRemove(item)}
                    disabled={busy}
                    aria-label={`حذف ${item.courtName} از سبد`}
                  >
                    {busyKey === item.key ? "در حال حذف…" : "حذف"}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {productItems.length > 0 ? (
        <section className="cpc-section" aria-labelledby="cpc-product-heading">
          <h2 id="cpc-product-heading" className="cpc-section-title">
            محصولات
          </h2>
          <ul className="cpc-item-list">
            {productItems.map((item) => {
              const image = resolveMediaUrl(item.imageUrl);
              const showImage = image !== null && !failedImages.has(item.key);
              return (
                <li key={item.key} className="cpc-item">
                  {showImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={image} alt={item.productName} width={72} height={72} loading="lazy" className="cpc-item-img" onError={() => noteFailedImage(item.key)} />
                  ) : (
                    <span className="cpc-item-img-fallback" aria-hidden="true">
                      {item.productName.trim().charAt(0) || "ف"}
                    </span>
                  )}
                  <div className="cpc-item-body">
                    <div className="cpc-item-head">
                      <span className="cpc-item-title">{item.productName}</span>
                      <span className="cpc-item-price">{formatPrice(item.unitPrice)}</span>
                    </div>
                    <p className="cpc-item-sub">{item.clubName}</p>
                    {item.description ? <p className="cpc-item-sub cpc-item-desc">{item.description}</p> : null}
                    <p className="cpc-item-sub">
                      جمع ردیف: <strong>{formatPrice(item.unitPrice * item.quantity)}</strong>
                    </p>
                  </div>
                  <div className="cpc-item-actions">
                    {isSignedIn ? (
                      <span className="cpc-qty-static">تعداد: {formatCount(item.quantity)}</span>
                    ) : (
                      <span className="cpc-qty" role="group" aria-label={`تعداد ${item.productName}`}>
                        <button
                          type="button"
                          className="cpc-qty-btn"
                          onClick={() => handleQuantity(item, item.quantity - 1)}
                          disabled={item.quantity <= 1}
                          aria-label={`کاهش تعداد ${item.productName}`}
                        >
                          −
                        </button>
                        <span className="cpc-qty-value">{formatCount(item.quantity)}</span>
                        <button
                          type="button"
                          className="cpc-qty-btn"
                          onClick={() => handleQuantity(item, item.quantity + 1)}
                          disabled={item.stockQuantity !== null && item.stockQuantity !== undefined ? item.quantity >= item.stockQuantity : false}
                          aria-label={`افزایش تعداد ${item.productName}`}
                        >
                          +
                        </button>
                      </span>
                    )}
                    <button
                      type="button"
                      className="cpc-remove-btn"
                      onClick={() => handleRemove(item)}
                      disabled={busy}
                      aria-label={`حذف ${item.productName} از سبد`}
                    >
                      {busyKey === item.key ? "در حال حذف…" : "حذف"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="cpc-summary" aria-label="خلاصه سبد خرید">
        <div className="cpc-summary-row">
          <span>تعداد اقلام</span>
          <strong>{formatCount(itemCount)}</strong>
        </div>
        <div className="cpc-summary-row cpc-summary-total">
          <span>{groups.length > 1 ? "جمع اقلام (چند باشگاه)" : "جمع اقلام"}</span>
          <strong>{formatPrice(subtotal)}</strong>
        </div>
        {isSignedIn ? null : (
          <p className="cpc-muted cpc-summary-note">مبلغ نهایی در مرحله تسویه توسط سرور محاسبه می‌شود.</p>
        )}
        {mixedSellerConflict ? (
          <button type="button" className="cpc-primary-btn" disabled>
            ادامه جهت تسویه حساب
          </button>
        ) : isSignedIn ? (
          <Link href="/orders" className="cpc-primary-btn">
            ادامه جهت تسویه حساب
          </Link>
        ) : (
          <Link href="/login?next=/orders" className="cpc-primary-btn">
            ورود و ادامه تسویه حساب
          </Link>
        )}
        <Link href="/clubs" className="cpc-ghost-btn">
          ادامه خرید
        </Link>
        {!isSignedIn ? (
          confirmingClear ? (
            <button type="button" className="cpc-clear-btn" onClick={handleClearLocal}>
              تأیید خالی کردن سبد
            </button>
          ) : (
            <button type="button" className="cpc-clear-btn" onClick={() => setConfirmingClear(true)}>
              خالی کردن سبد
            </button>
          )
        ) : null}
      </section>
    </div>
  );
}

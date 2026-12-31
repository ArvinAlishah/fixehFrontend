"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { mutate as globalMutate } from "swr";
import { Notice } from "@/components/notice";
import { OrderList, OrderStatusBadge } from "@/components/store/order-list";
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
  type ServerCart,
} from "@/lib/cart";
import { ApiError, errorMessage, readApiError } from "@/lib/errors";
import { proxyPath } from "@/lib/fetcher";
import { formatCount, formatDateTime, formatPrice, parseApiDateTime, resolveMediaUrl } from "@/lib/format";
import { formatJalaliDate, toPersianDigits } from "@/lib/jalali";
import {
  DELIVERY_ADDRESS_MAX_LENGTH,
  ORDER_STATUS,
  OrderStatus,
  PAY_METHOD_GATEWAY,
  PAY_METHOD_WALLET,
  storeKeys,
  type OrderPayResult,
} from "@/lib/store";
import "./orders-client.css";

const ADDRESS_STORAGE_KEY = "fixeh-delivery-address";

type CheckoutItem = {
  name?: string;
  productName?: string;
  quantity?: number;
  unitPrice?: number;
};

type CheckoutResult = {
  orderId: number;
  status: number;
  totalAmount: number;
  deliveryAddress?: string | null;
  createdAt?: string;
  holdsExpireAt?: string | null;
  items?: CheckoutItem[];
  courtSlots?: unknown[];
};

function readStoredAddress(): string {
  try {
    return window.sessionStorage.getItem(ADDRESS_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function storeAddress(value: string) {
  try {
    if (value.trim()) window.sessionStorage.setItem(ADDRESS_STORAGE_KEY, value.trim());
    else window.sessionStorage.removeItem(ADDRESS_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function itemMeta(item: CartItem): string {
  if (item.kind === "court") {
    const date = item.date ? formatJalaliDate(item.date) : "";
    const time = item.timeLabel ?? `${toPersianDigits(item.startTime)} تا ${toPersianDigits(item.endTime)}`;
    return `${date} · ${time}`;
  }
  return item.description ? item.description : "محصول فروشگاه";
}

export function OrdersClient({ isSignedIn }: { isSignedIn: boolean }) {
  const router = useRouter();
  const localCart = useCart();
  const localWarnings = useCartWarnings();
  const [serverCart, setServerCart] = useState<ServerCart | null>(null);
  const [serverLoading, setServerLoading] = useState(isSignedIn);
  const [serverError, setServerError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [address, setAddress] = useState("");
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [checkout, setCheckout] = useState<CheckoutResult | null>(null);
  const [paying, setPaying] = useState<number | null>(null);

  const refreshServerCart = useCallback(async () => {
    const fresh = await fetchServerCart();
    setServerCart(fresh);
    setServerError(null);
    notifyCartChanged();
    return fresh;
  }, []);

  useEffect(() => {
    setAddress(readStoredAddress());
  }, []);

  useEffect(() => {
    if (!isSignedIn) return;
    let active = true;
    setServerLoading(true);
    void (async () => {
      try {
        const mergeResult = await mergeGuestCart();
        if (!active) return;
        if (mergeResult.warnings.length > 0) setWarnings(mergeResult.warnings);
        const fresh = await fetchServerCart();
        if (!active) return;
        setServerCart(fresh);
        setServerError(null);
        notifyCartChanged();
      } catch (caught) {
        if (active) setServerError(errorMessage(caught));
      } finally {
        if (active) setServerLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [isSignedIn]);

  const activeItems = useMemo(() => {
    if (!isSignedIn) return localCart.items;
    return serverCart?.items ?? [];
  }, [isSignedIn, localCart.items, serverCart]);

  const groups = useMemo(() => groupCartByClub(activeItems), [activeItems]);
  const subtotal = useMemo(
    () => activeItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [activeItems],
  );
  const clubIdSet = useMemo(
    () => new Set(activeItems.filter((item) => item.clubId !== null && item.clubId > 0).map((item) => item.clubId as number)),
    [activeItems],
  );
  const mixedSellerConflict = clubIdSet.size > 1;
  const hasPhysicalProducts = activeItems.some((item) => item.kind === "product");

  const allWarnings = useMemo(() => {
    const seen = new Set<string>();
    const merged: string[] = [];
    for (const warning of [...warnings, ...localWarnings, ...(serverCart?.warnings ?? [])]) {
      if (!warning || seen.has(warning)) continue;
      seen.add(warning);
      merged.push(warning);
    }
    return merged;
  }, [warnings, localWarnings, serverCart]);

  async function handleRemove(item: CartItem) {
    setBusyKey(item.key);
    setFeedback(null);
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
  }

  function handleQuantity(item: CartItem, nextQuantity: number) {
    updateCartQuantity(item.key, nextQuantity);
  }

  function handleContinue() {
    setFeedback(null);
    if (!isSignedIn) {
      storeAddress(address);
      router.push("/login?next=/orders");
      return;
    }
    if (mixedSellerConflict) {
      setFeedback({
        tone: "error",
        text: "اقلام سبد خرید از بیش از یک باشگاه هستند. برای ثبت سفارش فقط اقلام یک باشگاه (به‌همراه محصولات فیکسه) را نگه دارید.",
      });
      return;
    }
    if (hasPhysicalProducts && address.trim().length < 5) {
      setFeedback({ tone: "error", text: "برای محصولات فیزیکی، نشانی تحویل را وارد کنید." });
      return;
    }
    storeAddress(address);
    void submitCheckout();
  }

  async function submitCheckout() {
    setSubmitting(true);
    try {
      const body = hasPhysicalProducts ? { deliveryAddress: address.trim() } : {};
      const response = await fetch(proxyPath("cart/checkout"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) throw await readApiError(response);
      const result = (await response.json()) as CheckoutResult;
      setCheckout(result);
      clearCart();
      setAddress("");
      storeAddress("");
      setFeedback(null);
      try {
        await refreshServerCart();
      } catch {
        // cart refresh failure must not hide a successful checkout
      }
      void globalMutate(storeKeys.myOrders);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        setFeedback({ tone: "error", text: errorMessage(caught) });
        try {
          await refreshServerCart();
        } catch {
          // ignore refresh failure
        }
      } else {
        setFeedback({ tone: "error", text: errorMessage(caught) });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function payOrder(orderId: number, method: number) {
    setPaying(method);
    setFeedback(null);
    try {
      const result = await fetch(proxyPath(`orders/${orderId}/pay`), {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ method }),
      });
      if (!result.ok) throw await readApiError(result);
      const payload = (await result.json()) as OrderPayResult;
      if (payload.status === "RedirectToGateway") {
        if (!payload.redirectUrl) throw new Error("درگاه پرداخت آدرس بازگشتی ندارد. لطفاً دوباره تلاش کنید.");
        window.location.assign(payload.redirectUrl);
        return;
      }
      setCheckout((current) => (current ? { ...current, status: OrderStatus.Paid } : current));
      setFeedback({
        tone: "success",
        text: `پرداخت سفارش شماره ${formatCount(orderId)} با کیف پول انجام شد.`,
      });
      void globalMutate(storeKeys.myOrders);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        setFeedback({ tone: "error", text: errorMessage(caught) });
        try {
          await refreshServerCart();
        } catch {
          // ignore refresh failure
        }
      } else {
        setFeedback({ tone: "error", text: errorMessage(caught) });
      }
    } finally {
      setPaying(null);
    }
  }

  const showEmpty = !serverLoading && activeItems.length === 0 && !checkout;

  return (
    <div className="stack-xl">
      <section className="oc-card" aria-label="سبد خرید">
        <div className="oc-head">
          <div>
            <h2 className="oc-title">سبد خرید</h2>
            <p className="oc-sub">
              {isSignedIn
                ? "اقلام رزرو زمین و محصولات غرفه‌ها در یک سبد."
                : "بدون ورود می‌توانید سبد را مدیریت کنید؛ برای پرداخت وارد حساب شوید."}
            </p>
          </div>
          {activeItems.length > 0 ? (
            <span className="oc-count">{formatCount(activeItems.length)} قلم</span>
          ) : null}
        </div>

        {allWarnings.length > 0 ? (
          <div className="oc-warnings">
            {allWarnings.map((warning, index) => (
              <Notice key={`${warning}-${index}`} tone="info">
                {warning}
              </Notice>
            ))}
          </div>
        ) : null}

        {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}

        {isSignedIn && serverError ? (
          <Notice tone="error">{serverError}</Notice>
        ) : null}

        {isSignedIn && serverLoading ? (
          <p className="oc-loading" role="status">
            در حال دریافت سبد خرید…
          </p>
        ) : null}

        {checkout ? (
          <div className="oc-order-success" role="status">
            <div className="oc-order-head">
              <h3 className="oc-order-title">سفارش شماره {toPersianDigits(checkout.orderId)} ثبت شد</h3>
              <OrderStatusBadge status={checkout.status} />
            </div>
            <p className="oc-order-meta">
              مبلغ کل: <strong>{formatPrice(checkout.totalAmount)}</strong>
              {checkout.holdsExpireAt
                ? ` — مهلت نگه‌داشتن ساعت‌ها تا ${formatDateTime(parseApiDateTime(checkout.holdsExpireAt))}`
                : ""}
            </p>
            {checkout.deliveryAddress ? (
              <p className="oc-order-meta">نشانی تحویل: {checkout.deliveryAddress}</p>
            ) : null}
            {Array.isArray(checkout.items) && checkout.items.length > 0 ? (
              <ul className="oc-order-items">
                {checkout.items.map((item, index) => (
                  <li key={`${item.name ?? item.productName ?? "item"}-${index}`}>
                    <span>
                      {(item.name ?? item.productName ?? "قلم سفارش")}
                      {item.quantity ? ` × ${formatCount(item.quantity)}` : ""}
                    </span>
                    {typeof item.unitPrice === "number" && item.quantity ? (
                      <span>{formatPrice(item.unitPrice * item.quantity)}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
            {checkout.status === OrderStatus.Pending ? (
              <div className="oc-pay-actions">
                <button
                  type="button"
                  className="oc-primary-btn"
                  disabled={paying !== null}
                  onClick={() => payOrder(checkout.orderId, PAY_METHOD_WALLET)}
                >
                  {paying === PAY_METHOD_WALLET ? "در حال پرداخت…" : "پرداخت با کیف پول"}
                </button>
                <button
                  type="button"
                  className="oc-ghost-btn"
                  disabled={paying !== null}
                  onClick={() => payOrder(checkout.orderId, PAY_METHOD_GATEWAY)}
                >
                  {paying === PAY_METHOD_GATEWAY ? "در حال انتقال…" : "پرداخت از درگاه"}
                </button>
                <Link href="/orders" className="oc-link">
                  مشاهده سفارش‌های من
                </Link>
              </div>
            ) : (
              <p className="oc-order-meta">
                {ORDER_STATUS[checkout.status]?.label ?? "وضعیت نامشخص"}
              </p>
            )}
          </div>
        ) : null}

        {!checkout && activeItems.length > 0 ? (
          <>
            <div className="oc-groups">
              {groups.map((group) => (
                <div key={group.key} className="oc-group">
                  <div className="oc-group-head">
                    <h3 className="oc-group-name">
                      {group.isPlatform ? (
                        group.clubName
                      ) : (
                        <Link href={`/clubs/${group.clubId}`}>{group.clubName}</Link>
                      )}
                    </h3>
                    <span className="oc-group-count">{formatCount(group.count)} قلم</span>
                  </div>
                  <ul className="oc-items">
                    {group.items.map((item) => {
                      const image = resolveMediaUrl(item.imageUrl);
                      const busy = busyKey === item.key;
                      const canEditQuantity =
                        !isSignedIn && item.kind === "product";
                      const maxQuantity = Math.min(20, item.stockQuantity ?? 20);
                      return (
                        <li key={item.key} className="oc-item">
                          <div className="oc-item-media">
                            {image ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={image} alt="" />
                            ) : (
                              <span aria-hidden="true" className="oc-item-placeholder">
                                {item.kind === "court" ? "زمین" : "کالا"}
                              </span>
                            )}
                          </div>
                          <div className="oc-item-body">
                            <div className="oc-item-head">
                              <span className="oc-item-title">
                                {item.kind === "court" ? (
                                  item.courtName
                                ) : (
                                  item.productName
                                )}
                              </span>
                              <span className="oc-item-kind">
                                {item.kind === "court" ? "رزرو زمین" : "محصول"}
                              </span>
                            </div>
                            <span className="oc-item-meta">{itemMeta(item)}</span>
                            {item.kind === "product" && typeof item.available === "boolean" && !item.available ? (
                              <span className="oc-item-alert">این کالا در حال حاضر موجود نیست.</span>
                            ) : null}
                            {item.kind === "court" && item.available === false ? (
                              <span className="oc-item-alert">این ساعت دیگر آزاد نیست.</span>
                            ) : null}
                            <div className="oc-item-foot">
                              {canEditQuantity ? (
                                <div className="oc-qty" role="group" aria-label={`تعداد ${item.title}`}>
                                  <button
                                    type="button"
                                    aria-label={`کاهش تعداد ${item.title}`}
                                    disabled={item.quantity <= 1 || busy}
                                    onClick={() => handleQuantity(item, item.quantity - 1)}
                                  >
                                    −
                                  </button>
                                  <span aria-live="polite">{formatCount(item.quantity)}</span>
                                  <button
                                    type="button"
                                    aria-label={`افزایش تعداد ${item.title}`}
                                    disabled={item.quantity >= maxQuantity || busy}
                                    onClick={() => handleQuantity(item, item.quantity + 1)}
                                  >
                                    +
                                  </button>
                                </div>
                              ) : (
                                <span className="oc-item-qty">
                                  تعداد: {formatCount(item.quantity)}
                                </span>
                              )}
                              <span className="oc-item-price">
                                {formatPrice(item.unitPrice * item.quantity)}
                              </span>
                              <button
                                type="button"
                                className="oc-remove-btn"
                                disabled={busy}
                                onClick={() => void handleRemove(item)}
                                aria-label={`حذف ${item.title} از سبد`}
                              >
                                {busy ? "در حال حذف…" : "حذف"}
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>

            {mixedSellerConflict ? (
              <Notice tone="info">
                اقلام سبد خرید از بیش از یک باشگاه هستند. در هر سفارش فقط اقلام یک باشگاه (به‌همراه محصولات فروشگاه
                فیکسه) قابل پرداخت است؛ موارد باشگاه‌های دیگر را حذف کنید.
              </Notice>
            ) : null}

            {hasPhysicalProducts ? (
              <div className="oc-field">
                <label htmlFor="oc-delivery-address">نشانی تحویل محصولات</label>
                <textarea
                  id="oc-delivery-address"
                  rows={3}
                  maxLength={DELIVERY_ADDRESS_MAX_LENGTH}
                  value={address}
                  placeholder="نشانی کامل پستی برای ارسال محصولات فیزیکی"
                  onChange={(event) => setAddress(event.target.value)}
                />
                <span className="oc-field-hint">
                  {isSignedIn
                    ? "برای سفارش‌هایی که محصول فیزیکی دارند، وارد کردن نشانی الزامی است."
                    : "پس از ورود، همین نشانی برای تکمیل سفارش استفاده می‌شود."}
                </span>
              </div>
            ) : null}

            <div className="oc-summary">
              <div className="oc-summary-row">
                <span>جمع اقلام</span>
                <strong className="oc-subtotal">{formatPrice(subtotal)}</strong>
              </div>
              <button
                type="button"
                className="oc-primary-btn oc-checkout-btn"
                disabled={submitting || (isSignedIn && mixedSellerConflict)}
                onClick={handleContinue}
              >
                {submitting ? "در حال ثبت سفارش…" : "ادامه جهت پرداخت"}
              </button>
              {!isSignedIn ? (
                <p className="oc-summary-hint">
                  برای تکمیل پرداخت وارد حساب می‌شوید؛ اقلام سبد حفظ می‌شوند.
                </p>
              ) : null}
              <Link href="/clubs" className="oc-link">
                ادامه خرید و مشاهده باشگاه‌ها ←
              </Link>
            </div>
          </>
        ) : null}

        {showEmpty ? (
          <div className="oc-empty">
            <p>سبد خرید شما خالی است.</p>
            <div className="oc-empty-actions">
              <Link href="/clubs" className="oc-primary-btn">
                مشاهده باشگاه‌ها
              </Link>
              <Link href="/marketplace" className="oc-ghost-btn">
                بازارچه
              </Link>
            </div>
          </div>
        ) : null}
      </section>

      {isSignedIn ? (
        <section className="stack-lg" aria-label="سفارش‌های من">
          <header className="oc-history-head">
            <h2 className="oc-title">سفارش‌های من</h2>
            <p className="oc-sub">سفارش‌های ثبت‌شده و وضعیت پرداخت آن‌ها.</p>
          </header>
          <OrderList />
        </section>
      ) : (
        <p className="oc-guest-note">
          قبلاً سفارش داده‌اید؟ <Link href="/login?next=/orders">وارد حساب شوید</Link> تا سفارش‌هایتان را ببینید.
        </p>
      )}
    </div>
  );
}

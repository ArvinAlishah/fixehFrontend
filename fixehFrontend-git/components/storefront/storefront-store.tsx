"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Notice } from "@/components/notice";
import { OrderStatusBadge } from "@/components/store/order-list";
import { apiMutate } from "@/lib/fetcher";
import { errorMessage } from "@/lib/errors";
import { formatCount, formatPrice, resolveMediaUrl } from "@/lib/format";
import {
  DELIVERY_ADDRESS_MAX_LENGTH,
  MAX_LINE_QUANTITY,
  Order,
  OrderPayResult,
  PAY_METHOD_GATEWAY,
  PAY_METHOD_WALLET,
  PRODUCT_CATEGORY_LABELS,
  Product,
  useClubProducts,
} from "@/lib/store";
import { SmartImage } from "./storefront-image";
import { CartIcon, CloseIcon, MinusIcon, PlusIcon } from "./storefront-icons";

type StorefrontStoreProps = { clubId: number };

type PendingAction = "submit" | "wallet" | "gateway" | "cancel";

export function StorefrontStore({ clubId }: StorefrontStoreProps) {
  const { data, error, isLoading, hasMore, showMore } = useClubProducts(clubId);
  const products = data?.items ?? null;

  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [address, setAddress] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!checkoutOpen) return;
    restoreFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialogRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && pending === null) {
        setCheckoutOpen(false);
        return;
      }
      if (event.key === "Tab") {
        const focusable = dialogRef.current?.querySelectorAll<HTMLElement>("button:not([disabled]), textarea:not([disabled]), a[href]");
        if (!focusable || focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      const target = restoreFocusRef.current;
      if (target) window.setTimeout(() => target.focus(), 0);
    };
  }, [checkoutOpen, pending]);

  const setQuantity = (product: Product, next: number) => {
    const max = Math.min(product.stockQuantity, MAX_LINE_QUANTITY);
    const value = Math.max(0, Math.min(max, Math.round(next)));
    setQuantities((current) => {
      const copy = { ...current };
      if (value <= 0) delete copy[product.id];
      else copy[product.id] = value;
      return copy;
    });
    setSubmitError(null);
  };

  const selectedLines = (products ?? [])
    .filter((product) => (quantities[product.id] ?? 0) > 0)
    .map((product) => ({ product, quantity: quantities[product.id] }));
  const totalQuantity = selectedLines.reduce((sum, line) => sum + line.quantity, 0);
  const totalAmount = selectedLines.reduce(
    (sum, line) => sum + line.product.price * line.quantity,
    0,
  );

  async function handleSubmitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selectedLines.length === 0 || pending !== null) return;
    const trimmedAddress = address.trim();
    if (!trimmedAddress) {
      setSubmitError("نشانی تحویل را وارد کنید.");
      return;
    }

    setPending("submit");
    setSubmitError(null);
    setSuccess(null);
    try {
      const order = await apiMutate<Order>("orders", {
        items: selectedLines.map((line) => ({
          productId: line.product.id,
          quantity: line.quantity,
        })),
        deliveryAddress: trimmedAddress,
      });
      setCreatedOrder(order);
      setQuantities({});
      setAddress("");
      setCheckoutOpen(false);
      setToast(`سفارش شماره ${formatCount(order.id)} با موفقیت ثبت شد.`);
    } catch (caught) {
      setSubmitError(errorMessage(caught));
    } finally {
      setPending(null);
    }
  }

  async function handlePay(method: number) {
    if (!createdOrder || pending !== null) return;
    setPending(method === PAY_METHOD_WALLET ? "wallet" : "gateway");
    setActionError(null);
    setSuccess(null);
    try {
      const result = await apiMutate<OrderPayResult>(`orders/${createdOrder.id}/pay`, { method });
      if (result.status === "RedirectToGateway") {
        if (!result.redirectUrl) throw new Error("درگاه پرداخت آدرس بازگشتی ندارد. لطفاً دوباره تلاش کنید.");
        window.location.assign(result.redirectUrl);
        return;
      }
      const message = `پرداخت سفارش شماره ${formatCount(createdOrder.id)} با کیف پول انجام شد.`;
      setSuccess(message);
      setToast(message);
      setCreatedOrder(null);
    } catch (caught) {
      setActionError(errorMessage(caught));
    } finally {
      setPending(null);
    }
  }

  async function handleCancelOrder() {
    if (!createdOrder || pending !== null) return;
    if (!window.confirm("این سفارش لغو شود؟")) return;
    setPending("cancel");
    setActionError(null);
    setSuccess(null);
    try {
      await apiMutate(`orders/${createdOrder.id}/cancel`);
      const message = `سفارش شماره ${formatCount(createdOrder.id)} لغو شد.`;
      setSuccess(message);
      setToast(message);
      setCreatedOrder(null);
    } catch (caught) {
      setActionError(errorMessage(caught));
    } finally {
      setPending(null);
    }
  }

  const toastNode = toast && typeof document !== "undefined"
    ? createPortal(
        <div className="sf-toast" role="status" aria-live="polite">
          {toast}
        </div>,
        document.body,
      )
    : null;

  const checkoutModal = checkoutOpen && typeof document !== "undefined"
    ? createPortal(
        <div className="sf-modal-backdrop" onClick={() => { if (pending === null) setCheckoutOpen(false); }}>
          <div
            ref={dialogRef}
            className="sf-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sf-checkout-title"
            tabIndex={-1}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sf-modal-head">
              <h3 id="sf-checkout-title">تکمیل سفارش</h3>
              <button
                type="button"
                className="sf-icon-btn"
                onClick={() => setCheckoutOpen(false)}
                aria-label="بستن"
                disabled={pending !== null}
              >
                <CloseIcon size={18} />
              </button>
            </div>
            <form className="sf-modal-form" onSubmit={handleSubmitOrder}>
              <ul className="sf-checkout-lines">
                {selectedLines.map(({ product, quantity }) => (
                  <li key={product.id}>
                    <span>{product.name} × {formatCount(quantity)}</span>
                    <strong>{formatPrice(product.price * quantity)}</strong>
                  </li>
                ))}
              </ul>
              <div className="sf-checkout-total">
                <span>مبلغ قابل پرداخت</span>
                <strong>{formatPrice(totalAmount)}</strong>
              </div>
              <label className="sf-field" htmlFor="sf-checkout-address">
                <span>نشانی تحویل</span>
                <textarea
                  id="sf-checkout-address"
                  value={address}
                  onChange={(event) => { setAddress(event.target.value); setSubmitError(null); }}
                  maxLength={DELIVERY_ADDRESS_MAX_LENGTH}
                  rows={3}
                  placeholder="نشانی کامل تحویل کالا"
                  aria-invalid={submitError ? true : undefined}
                  aria-describedby={submitError ? "sf-checkout-error" : undefined}
                  required
                />
              </label>
              {submitError ? (
                <p id="sf-checkout-error" className="sf-field-error" role="alert">{submitError}</p>
              ) : null}
              <div className="sf-modal-actions">
                <button
                  type="button"
                  className="sf-btn sf-btn-secondary"
                  onClick={() => setCheckoutOpen(false)}
                  disabled={pending !== null}
                >
                  انصراف
                </button>
                <button type="submit" className="sf-btn sf-btn-primary" disabled={pending !== null || selectedLines.length === 0}>
                  {pending === "submit" ? "در حال ثبت سفارش…" : "ثبت سفارش"}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body,
      )
    : null;

  return (
    <section id="store" className="sf-section sf-anchor" aria-labelledby="sf-store-title">
      <div className="sf-section-head">
        <div>
          <p className="sf-section-eyebrow">فروشگاه باشگاه</p>
          <h2 id="sf-store-title" className="sf-section-title">
            خرید آنلاین
          </h2>
        </div>
        {products && products.length > 0 ? <span className="sf-count">{formatCount(data?.total ?? products.length)} کالا</span> : null}
      </div>

      {success ? <Notice tone="success">{success}</Notice> : null}
      {error ? (
        <Notice tone="error">
          دریافت محصولات فروشگاه انجام نشد. {errorMessage(error)}
        </Notice>
      ) : null}

      {isLoading ? (
        <div className="sf-product-grid" aria-busy="true" aria-label="در حال دریافت محصولات">
          {Array.from({ length: 4 }, (_, index) => <span className="sf-product-skeleton" key={index} />)}
        </div>
      ) : !error && products && products.length === 0 ? (
        <div className="sf-store-empty">
          <CartIcon size={20} />
          <p>فعلاً محصولی برای فروش در این باشگاه ثبت نشده است.</p>
        </div>
      ) : products && products.length > 0 ? (
        <>
          <ul className="sf-product-grid">
            {products.map((product) => {
              const quantity = quantities[product.id] ?? 0;
              const max = Math.min(product.stockQuantity, MAX_LINE_QUANTITY);
              const isSoldOut = product.stockQuantity <= 0;
              return (
                <li key={product.id}>
                  <article className={`sf-product-card${quantity > 0 ? " is-selected" : ""}${isSoldOut ? " is-soldout" : ""}`}>
                    <div className="sf-product-media">
                      <SmartImage
                        src={resolveMediaUrl(product.imageUrl)}
                        alt={product.name}
                        fallbackLabel={product.name.charAt(0)}
                      />
                    </div>
                    <div className="sf-product-body">
                      <span className="sf-product-category">{PRODUCT_CATEGORY_LABELS[product.category] ?? "کالا"}</span>
                      <h3 className="sf-product-name">{product.name}</h3>
                      {product.description ? <p className="sf-product-desc">{product.description}</p> : null}
                      <div className="sf-product-foot">
                        <div>
                          <strong className="sf-product-price">{formatPrice(product.price)}</strong>
                          {isSoldOut ? <span className="sf-badge sf-badge-muted">ناموجود</span> : null}
                        </div>
                        {isSoldOut ? null : (
                          <div className="sf-stepper" role="group" aria-label={`تعداد ${product.name}`}>
                            <button
                              type="button"
                              onClick={() => setQuantity(product, quantity + 1)}
                              disabled={quantity >= max}
                              aria-label="افزایش تعداد"
                            >
                              <PlusIcon size={16} />
                            </button>
                            <span aria-live="polite">{formatCount(quantity)}</span>
                            <button
                              type="button"
                              onClick={() => setQuantity(product, quantity - 1)}
                              disabled={quantity <= 0}
                              aria-label="کاهش تعداد"
                            >
                              <MinusIcon size={16} />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>

          {hasMore ? (
            <div className="sf-section-more">
              <button type="button" className="sf-btn sf-btn-ghost" onClick={showMore} disabled={isLoading}>
                نمایش محصولات بیشتر
              </button>
            </div>
          ) : null}
        </>
      ) : null}

      {createdOrder ? (
        <div className="sf-created-order" aria-live="polite">
          <div className="sf-created-order-head">
            <h3>سفارش شماره {formatCount(createdOrder.id)}</h3>
            <OrderStatusBadge status={createdOrder.status} />
          </div>
          <p>مبلغ سفارش: <strong>{formatPrice(createdOrder.totalAmount)}</strong></p>
          {actionError ? <Notice tone="error">{actionError}</Notice> : null}
          <div className="sf-created-order-actions">
            <button
              type="button"
              className="sf-btn sf-btn-primary"
              onClick={() => handlePay(PAY_METHOD_WALLET)}
              disabled={pending !== null}
            >
              {pending === "wallet" ? "در حال پرداخت…" : "پرداخت با کیف پول"}
            </button>
            <button
              type="button"
              className="sf-btn sf-btn-primary"
              onClick={() => handlePay(PAY_METHOD_GATEWAY)}
              disabled={pending !== null}
            >
              {pending === "gateway" ? "در حال انتقال به درگاه…" : "پرداخت از درگاه"}
            </button>
            <button
              type="button"
              className="sf-btn sf-btn-secondary"
              onClick={handleCancelOrder}
              disabled={pending !== null}
            >
              {pending === "cancel" ? "در حال لغو…" : "لغو سفارش"}
            </button>
          </div>
        </div>
      ) : null}

      {totalQuantity > 0 && !createdOrder ? (
        <div className="sf-cartbar" role="region" aria-label="خلاصه سبد خرید">
          <span className="sf-cartbar-summary">
            <CartIcon size={17} />
            <span>{formatCount(totalQuantity)} کالا</span>
            <span aria-hidden="true">—</span>
            <strong>{formatPrice(totalAmount)}</strong>
          </span>
          <button
            type="button"
            className="sf-btn sf-btn-primary"
            onClick={() => { setSubmitError(null); setCheckoutOpen(true); }}
          >
            ادامه خرید
          </button>
        </div>
      ) : null}

      {checkoutModal}
      {toastNode}
    </section>
  );
}

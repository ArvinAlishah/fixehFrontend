"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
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

type StorefrontStoreProps = { clubId: number };

type PendingAction = "submit" | "wallet" | "gateway" | "cancel";

export function StorefrontStore({ clubId }: StorefrontStoreProps) {
  const { data, error, isLoading, hasMore, showMore } = useClubProducts(clubId);
  const products = data?.items ?? null;

  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [address, setAddress] = useState("");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);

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
      setSuccess(`پرداخت سفارش شماره ${formatCount(createdOrder.id)} با کیف پول انجام شد.`);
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
      setSuccess(`سفارش شماره ${formatCount(createdOrder.id)} لغو شد.`);
      setCreatedOrder(null);
    } catch (caught) {
      setActionError(errorMessage(caught));
    } finally {
      setPending(null);
    }
  }

  return (
    <section id="store" className="sf-section" aria-labelledby="sf-store-title">
      <div className="sf-section-head">
        <h2 id="sf-store-title" className="sf-section-title">
          فروشگاه
        </h2>
        {data ? <span className="sf-count">{formatCount(data.total)} محصول</span> : null}
      </div>

      {error ? <Notice tone="error">{errorMessage(error)}</Notice> : null}
      {isLoading ? <p className="sf-empty" role="status">در حال دریافت محصولات…</p> : null}

      {success ? (
        <Notice tone="success">
          {success} <Link href="/orders">مشاهده سفارش‌ها</Link>
        </Notice>
      ) : null}

      {products && products.length === 0 ? (
        <p className="sf-empty">هنوز محصولی برای این باشگاه ثبت نشده است.</p>
      ) : null}

      {products && products.length > 0 ? (
        <ul className="sf-store-grid">
          {products.map((product) => {
            const quantity = quantities[product.id] ?? 0;
            const max = Math.min(product.stockQuantity, MAX_LINE_QUANTITY);
            const isSoldOut = product.stockQuantity <= 0;
            return (
              <li key={product.id}>
                <article className="sf-store-card" aria-label={product.name}>
                  <div className="sf-store-media">
                    {resolveMediaUrl(product.imageUrl) ? (
                      <img src={resolveMediaUrl(product.imageUrl) ?? ""} alt={product.name} loading="lazy" />
                    ) : (
                      <span className="sf-store-placeholder" aria-hidden="true">
                        {product.name.charAt(0)}
                      </span>
                    )}
                    {isSoldOut ? <span className="sf-store-soldout">ناموجود</span> : null}
                  </div>
                  <div className="sf-store-body">
                    <h3 className="sf-store-name">{product.name}</h3>
                    {product.description ? <p className="sf-store-desc">{product.description}</p> : null}
                    <span className="sf-chip sf-store-chip">
                      {PRODUCT_CATEGORY_LABELS[product.category] ?? "سایر"}
                    </span>
                    <p className="sf-store-price">
                      {formatPrice(product.price)}
                      {isSoldOut ? null : <span>موجودی: {formatCount(product.stockQuantity)}</span>}
                    </p>
                    <div className="sf-store-qty">
                      {isSoldOut ? (
                        <span className="sf-store-meta">این محصول موجود نیست.</span>
                      ) : (
                        <>
                          <div className="sf-stepper" aria-label={`تعداد ${product.name}`}>
                            <button
                              type="button"
                              onClick={() => setQuantity(product, quantity - 1)}
                              disabled={quantity <= 0 || pending !== null}
                              aria-label="کاهش تعداد"
                            >
                              −
                            </button>
                            <span className="sf-stepper-count" aria-live="polite">
                              {formatCount(quantity)}
                            </span>
                            <button
                              type="button"
                              onClick={() => setQuantity(product, quantity + 1)}
                              disabled={quantity >= max || pending !== null}
                              aria-label="افزایش تعداد"
                            >
                              +
                            </button>
                          </div>
                          {quantity > 0 ? (
                            <button
                              type="button"
                              className="sf-store-remove"
                              onClick={() => setQuantity(product, 0)}
                              disabled={pending !== null}
                            >
                              حذف
                            </button>
                          ) : (
                            <span className="sf-store-meta small">تا {formatCount(max)} عدد</span>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      ) : null}

      {hasMore ? (
        <div className="sf-store-more">
          <button type="button" className="btn btn-ghost" onClick={showMore} disabled={isLoading}>
            نمایش محصولات بیشتر
          </button>
        </div>
      ) : null}

      {createdOrder ? (
        <div className="sf-store-order">
          <div className="sf-store-order-head">
            <h3 className="sf-store-order-title">
              سفارش شماره {formatCount(createdOrder.id)} ثبت شد
            </h3>
            <OrderStatusBadge status={createdOrder.status} />
          </div>
          <ul className="sf-store-lines">
            {createdOrder.items.map((item) => (
              <li key={item.productId} className="sf-store-line">
                <span>
                  {item.name} × {formatCount(item.quantity)}
                </span>
                <span>{formatPrice(item.unitPrice * item.quantity)}</span>
              </li>
            ))}
          </ul>
          <p className="sf-store-total">
            <span>مبلغ کل</span>
            <span>{formatPrice(createdOrder.totalAmount)}</span>
          </p>

          {actionError ? <Notice tone="error">{actionError}</Notice> : null}

          <div className="sf-store-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => handlePay(PAY_METHOD_WALLET)}
              disabled={pending !== null}
            >
              {pending === "wallet" ? "در حال پرداخت…" : "پرداخت با کیف پول"}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => handlePay(PAY_METHOD_GATEWAY)}
              disabled={pending !== null}
            >
              {pending === "gateway" ? "در حال انتقال به درگاه…" : "پرداخت از درگاه"}
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={handleCancelOrder}
              disabled={pending !== null}
            >
              {pending === "cancel" ? "در حال لغو…" : "لغو سفارش"}
            </button>
            <Link className="btn btn-ghost" href="/orders">
              سفارش‌های من
            </Link>
          </div>
          <p className="sf-store-meta small">
            سفارش تا زمان پرداخت در وضعیت «در انتظار پرداخت» می‌ماند و پس از پرداخت توسط باشگاه ارسال می‌شود.
          </p>
        </div>
      ) : selectedLines.length > 0 ? (
        <form className="sf-store-order" onSubmit={handleSubmitOrder}>
          <h3 className="sf-store-order-title">ثبت سفارش</h3>
          <ul className="sf-store-lines">
            {selectedLines.map((line) => (
              <li key={line.product.id} className="sf-store-line">
                <span>
                  {line.product.name} × {formatCount(line.quantity)}
                </span>
                <span>{formatPrice(line.product.price * line.quantity)}</span>
              </li>
            ))}
          </ul>
          <p className="sf-store-total">
            <span>مبلغ کل</span>
            <span>{formatPrice(totalAmount)}</span>
          </p>
          <div className="sf-store-field">
            <label htmlFor="sf-store-address">نشانی تحویل</label>
            <textarea
              id="sf-store-address"
              required
              maxLength={DELIVERY_ADDRESS_MAX_LENGTH}
              placeholder="خیابان، کوچه، پلاک…"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
            />
            <span className="sf-store-meta small">
              نشانی محل تحویل سفارش (حداکثر {formatCount(DELIVERY_ADDRESS_MAX_LENGTH)} حرف).
            </span>
          </div>
          {submitError ? <Notice tone="error">{submitError}</Notice> : null}
          <div className="sf-store-actions">
            <button type="submit" className="btn btn-primary" disabled={pending !== null}>
              {pending === "submit" ? "در حال ثبت سفارش…" : "ثبت سفارش"}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setQuantities({})}
              disabled={pending !== null}
            >
              خالی کردن سبد
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}

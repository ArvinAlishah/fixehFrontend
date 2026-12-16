"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import useSWR from "swr";
import { ImageUploader } from "@/components/ui/image-uploader";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { formatCount, formatPrice, resolveMediaUrl } from "@/lib/format";
import { useOwnerDashboard } from "@/lib/owner-hooks";
import {
  PRODUCT_CATEGORY_LABELS,
  PRODUCT_CATEGORY_OPTIONS,
  PRODUCT_PRICE_LIMITS,
  PRODUCT_STOCK_LIMITS,
  type Product,
} from "@/lib/store";
import "./store.css";

type Feedback = { tone: "success" | "error"; text: string };
type EditorState = Product | "new" | null;

export function StoreManager() {
  const { data: dashboard, error: dashboardError, isLoading: isDashboardLoading } = useOwnerDashboard();
  const clubId = dashboard?.clubId ?? null;

  const productsKey = clubId === null ? null : proxyPath(`products?clubId=${clubId}&pageSize=100`);
  const { data: productPage, error, isLoading, mutate } = useSWR<{
    items: Product[];
    total: number;
  }>(productsKey, apiFetcher);
  const products = productPage?.items ?? null;

  const [editor, setEditor] = useState<EditorState>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  if (dashboardError) return <Notice tone="error">{errorMessage(dashboardError)}</Notice>;
  if (isDashboardLoading) {
    return (
      <p className="muted" role="status">
        در حال دریافت اطلاعات…
      </p>
    );
  }

  if (clubId === null) {
    return (
      <div className="empty-state stack-sm">
        <h2 className="h4">ابتدا باشگاه خود را ثبت کنید</h2>
        <p className="muted">محصولات فروشگاه پس از ثبت باشگاه اضافه می‌شوند.</p>
        <div>
          <Link className="btn btn-primary" href="/panel/club">
            ثبت باشگاه
          </Link>
        </div>
      </div>
    );
  }

  const handleSaved = async (text: string) => {
    setEditor(null);
    setFeedback({ tone: "success", text });
    await mutate();
  };

  const deleteProduct = async (product: Product) => {
    if (!window.confirm(`محصول «${product.name}» از فروشگاه حذف شود؟`)) return;
    setDeletingId(product.id);
    setFeedback(null);
    try {
      await apiMutate(`products/${product.id}`, undefined, "DELETE");
      await mutate();
      setFeedback({ tone: "success", text: `محصول «${product.name}» حذف شد.` });
    } catch (caught) {
      setFeedback({ tone: "error", text: errorMessage(caught) });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="stack">
      <section className="stack" aria-labelledby="store-products-title">
        <div className="panel-head">
          <h2 id="store-products-title" className="h4">
            محصولات
          </h2>
          <p className="muted">{products ? `${formatCount(productPage?.total ?? 0)} محصول ثبت شده` : ""}</p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setEditor("new")}
            disabled={editor !== null}
          >
            افزودن محصول
          </button>
        </div>

        {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}
        {error ? <Notice tone="error">{errorMessage(error)}</Notice> : null}
        {isLoading ? (
          <p className="muted" role="status">
            در حال دریافت محصولات…
          </p>
        ) : null}

        {editor !== null ? (
          <ProductForm
            key={editor === "new" ? "new" : editor.id}
            product={editor === "new" ? null : editor}
            onSaved={handleSaved}
            onCancel={() => setEditor(null)}
          />
        ) : null}

        {products && products.length === 0 && editor === null ? (
          <div className="empty-state">
            <p className="muted">هنوز محصولی برای فروشگاه باشگاه ثبت نکرده‌اید.</p>
          </div>
        ) : null}

        {products && products.length > 0 ? (
          <ul className="store-product-list">
            {products.map((product) => {
              const cover = resolveMediaUrl(product.imageUrl);
              return (
                <li key={product.id} className="store-product-row">
                  <div className="store-product-side">
                    {cover ? (
                      <img className="store-product-thumb" src={cover} alt={product.name} loading="lazy" />
                    ) : (
                      <span className="store-product-thumb" aria-hidden="true">
                        {product.name.charAt(0)}
                      </span>
                    )}
                    <div className="stack-sm">
                      <strong>{product.name}</strong>
                      <span className="chip">{PRODUCT_CATEGORY_LABELS[product.category] ?? "سایر"}</span>
                      <span className="price">{formatPrice(product.price)}</span>
                      <span className="small muted">موجودی: {formatCount(product.stockQuantity)} عدد</span>
                    </div>
                  </div>
                  <div className="booking-actions">
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setEditor(product)}
                      disabled={editor !== null}
                    >
                      ویرایش
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      onClick={() => deleteProduct(product)}
                      disabled={deletingId === product.id}
                    >
                      حذف
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
      </section>

      <section className="stack" aria-labelledby="store-orders-title">
        <h2 id="store-orders-title" className="h4">
          سفارش‌ها
        </h2>
        <Notice tone="info">
          نمایش سفارش‌های دریافتی باشگاه در حال حاضر توسط سایت پشتیبانی نمی‌شود؛ سفارش‌های ثبت‌شده از طریق پنل
          کاربری خریداران قابل پیگیری است. تا زمان افزودن این قابلیت، وضعیت سفارش‌ها را از طریق پشتیبانی پیگیری کنید.
        </Notice>
      </section>
    </div>
  );
}

type ProductFormProps = {
  product: Product | null;
  onSaved: (message: string) => Promise<void>;
  onCancel: () => void;
};

function ProductForm({ product, onSaved, onCancel }: ProductFormProps) {
  const [name, setName] = useState(product?.name ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [category, setCategory] = useState(product?.category ?? 1);
  const [price, setPrice] = useState(product ? String(product.price) : "");
  const [stockQuantity, setStockQuantity] = useState(product ? String(product.stockQuantity) : "0");
  const [imageUrls, setImageUrls] = useState<string[]>(product?.imageUrl ? [product.imageUrl] : []);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function validate(priceValue: number, stockValue: number): string | null {
    if (!name.trim()) return "نام محصول را وارد کنید.";
    if (!Number.isInteger(priceValue) || priceValue < PRODUCT_PRICE_LIMITS.min || priceValue > PRODUCT_PRICE_LIMITS.max)
      return `قیمت باید عددی بین ${formatCount(PRODUCT_PRICE_LIMITS.min)} و ${formatCount(PRODUCT_PRICE_LIMITS.max)} تومان باشد.`;
    if (!Number.isInteger(stockValue) || stockValue < PRODUCT_STOCK_LIMITS.min || stockValue > PRODUCT_STOCK_LIMITS.max)
      return `موجودی باید عددی بین ${formatCount(PRODUCT_STOCK_LIMITS.min)} و ${formatCount(PRODUCT_STOCK_LIMITS.max)} باشد.`;
    if (imageUrls.length > 1) return "برای هر محصول حداکثر یک عکس مجاز است.";
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const priceValue = Number(price);
    const stockValue = Number(stockQuantity);

    const validationError = validate(priceValue, stockValue);
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSaving(true);
    setError(null);
    const payload = {
      name: name.trim(),
      description: description.trim() || null,
      imageUrl: imageUrls[0] ?? null,
      category,
      price: priceValue,
      stockQuantity: stockValue,
    };

    try {
      if (product) {
        await apiMutate(`products/${product.id}`, payload, "PUT");
        await onSaved("تغییرات محصول ذخیره شد.");
      } else {
        await apiMutate("products", payload);
        await onSaved("محصول جدید ثبت شد.");
      }
    } catch (caught) {
      setError(errorMessage(caught));
      setIsSaving(false);
    }
  }

  return (
    <form className="panel form-stack" onSubmit={handleSubmit}>
      <h3 className="h4">{product ? "ویرایش محصول" : "افزودن محصول جدید"}</h3>

      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="form-grid">
        <div className="field form-span-full">
          <label htmlFor="product-name">نام محصول</label>
          <input
            id="product-name"
            required
            maxLength={200}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="product-category">دسته‌بندی</label>
          <select
            id="product-category"
            value={category}
            onChange={(event) => setCategory(Number(event.target.value))}
          >
            {PRODUCT_CATEGORY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="product-price">قیمت (تومان)</label>
          <input
            id="product-price"
            type="number"
            dir="ltr"
            required
            min={PRODUCT_PRICE_LIMITS.min}
            max={PRODUCT_PRICE_LIMITS.max}
            step={1}
            value={price}
            onChange={(event) => setPrice(event.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="product-stock">موجودی (عدد)</label>
          <input
            id="product-stock"
            type="number"
            dir="ltr"
            min={PRODUCT_STOCK_LIMITS.min}
            max={PRODUCT_STOCK_LIMITS.max}
            step={1}
            value={stockQuantity}
            onChange={(event) => setStockQuantity(event.target.value)}
          />
        </div>

        <div className="field form-span-full">
          <label htmlFor="product-description">توضیحات</label>
          <textarea
            id="product-description"
            maxLength={2000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>
      </div>

      <div className="form-span-full">
        <ImageUploader
          kind="product"
          idPrefix="product"
          label="عکس محصول"
          value={imageUrls}
          max={1}
          onChange={setImageUrls}
        />
      </div>

      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={isSaving}>
          {isSaving ? "در حال ذخیره…" : "ذخیره محصول"}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={isSaving}>
          انصراف
        </button>
      </div>
    </form>
  );
}

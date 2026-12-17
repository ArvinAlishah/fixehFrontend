"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import { useToast } from "@/components/toast/toast-provider";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/ui/state-views";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate } from "@/lib/fetcher";
import { formatCount, formatPrice } from "@/lib/format";
import { useOwnerDashboard } from "@/lib/owner-hooks";
import {
  EXTRA_PRICE_LIMITS,
  EXTRA_PRICING_LABELS,
  EXTRA_PRICING_OPTIONS,
  storeKeys,
  type Extra,
} from "@/lib/store";
import "./store.css";

type EditorState = Extra | "new" | null;

export function ExtrasManager() {
  const toast = useToast();
  const {
    data: dashboard,
    error: dashboardError,
    isLoading: isDashboardLoading,
    mutate: mutateDashboard,
  } = useOwnerDashboard();
  const clubId = dashboard?.clubId ?? null;

  const { data: extras, error, isLoading, mutate } = useSWR<Extra[]>(
    clubId === null ? null : storeKeys.clubExtras(clubId),
    apiFetcher,
  );

  const [editor, setEditor] = useState<EditorState>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  if (dashboardError) return <ErrorState error={dashboardError} onRetry={() => void mutateDashboard()} />;
  if (isDashboardLoading) return <ListSkeleton rows={3} label="در حال دریافت اطلاعات باشگاه…" />;

  if (clubId === null) {
    return (
      <EmptyState
        title="ابتدا باشگاه خود را ثبت کنید"
        description="خدمات جانبی مانند اجاره راکت یا نوشیدنی پس از ثبت باشگاه اضافه می‌شوند."
        action={
          <Link className="btn btn-primary" href="/panel/club">
            ثبت باشگاه
          </Link>
        }
      />
    );
  }

  const handleSaved = async (text: string) => {
    setEditor(null);
    toast.success(text);
    await mutate();
  };

  const deleteExtra = async (extra: Extra) => {
    if (!window.confirm(`خدمت «${extra.name}» حذف شود؟ رزروهای گذشته حفظ می‌شوند اما دیگر قابل انتخاب نیست.`)) return;
    setDeletingId(extra.id);
    setDeleteError(null);
    try {
      await apiMutate(`clubs/${clubId}/extras/${extra.id}`, undefined, "DELETE");
      await mutate();
      toast.success(`خدمت «${extra.name}» حذف شد.`);
    } catch (caught) {
      const message = errorMessage(caught);
      setDeleteError(message);
      toast.error(message);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="stack">
      <div className="panel-head">
        <p className="muted">{extras ? `${formatCount(extras.length)} خدمت ثبت شده` : ""}</p>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setEditor("new")}
          disabled={editor !== null}
        >
          افزودن خدمت
        </button>
      </div>

      {deleteError ? <Notice tone="error">{deleteError}</Notice> : null}
      {error ? <ErrorState error={error} onRetry={() => void mutate()} /> : null}
      {isLoading ? <ListSkeleton rows={3} label="در حال دریافت خدمات…" /> : null}

      {editor !== null ? (
        <ExtraForm
          key={editor === "new" ? "new" : editor.id}
          clubId={clubId}
          extra={editor === "new" ? null : editor}
          onSaved={handleSaved}
          onCancel={() => setEditor(null)}
        />
      ) : null}

      {extras && extras.length === 0 && editor === null && !error ? (
        <EmptyState
          title="هنوز خدمت جانبی ثبت نکرده‌اید"
          description="خدمات جانبی هنگام رزرو به مشتریان نمایش داده می‌شوند؛ مثلاً اجاره‌ی راکت، توپ یا نوشیدنی."
          action={
            <button type="button" className="btn btn-primary" onClick={() => setEditor("new")}>
              افزودن اولین خدمت
            </button>
          }
        />
      ) : null}

      {extras && extras.length > 0 ? (
        <ul className="extras-list">
          {extras.map((extra) => (
            <li key={extra.id} className="extra-row stack-sm">
              <div className="row between wrap">
                <div className="stack-sm">
                  <strong>{extra.name}</strong>
                  <span className="price">
                    {formatPrice(extra.price)}{" "}
                    <span className="muted small">{EXTRA_PRICING_LABELS[extra.pricingType] ?? ""}</span>
                  </span>
                  {extra.description ? <span className="small muted">{extra.description}</span> : null}
                </div>
                <div className="stack-sm align-end">
                  <span className={`badge ${extra.isActive ? "badge-success" : "badge-neutral"}`}>
                    {extra.isActive ? "فعال" : "غیرفعال"}
                  </span>
                  <div className="booking-actions">
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => setEditor(extra)}
                      disabled={editor !== null}
                    >
                      ویرایش
                    </button>
                    {extra.isActive ? (
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={() => deleteExtra(extra)}
                        disabled={deletingId === extra.id}
                      >
                        حذف
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

type ExtraFormProps = {
  clubId: number;
  extra: Extra | null;
  onSaved: (message: string) => Promise<void>;
  onCancel: () => void;
};

function ExtraForm({ clubId, extra, onSaved, onCancel }: ExtraFormProps) {
  const [name, setName] = useState(extra?.name ?? "");
  const [description, setDescription] = useState(extra?.description ?? "");
  const [pricingType, setPricingType] = useState(extra?.pricingType ?? 1);
  const [price, setPrice] = useState(extra ? String(extra.price) : "");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const priceValue = Number(price);

    if (!name.trim()) {
      setError("نام خدمت را وارد کنید.");
      return;
    }
    if (!Number.isInteger(priceValue) || priceValue < EXTRA_PRICE_LIMITS.min || priceValue > EXTRA_PRICE_LIMITS.max) {
      setError(`قیمت باید عددی بین ${formatCount(EXTRA_PRICE_LIMITS.min)} و ${formatCount(EXTRA_PRICE_LIMITS.max)} تومان باشد.`);
      return;
    }

    setIsSaving(true);
    setError(null);
    const payload = {
      name: name.trim(),
      description: description.trim() || null,
      pricingType,
      price: priceValue,
    };

    try {
      if (extra) {
        await apiMutate(`clubs/${clubId}/extras/${extra.id}`, payload, "PUT");
        await onSaved("تغییرات خدمت ذخیره شد.");
      } else {
        await apiMutate(`clubs/${clubId}/extras`, payload);
        await onSaved("خدمت جدید ثبت شد.");
      }
    } catch (caught) {
      setError(errorMessage(caught));
      setIsSaving(false);
    }
  }

  return (
    <form className="panel form-stack" onSubmit={handleSubmit}>
      <h3 className="h4">{extra ? "ویرایش خدمت جانبی" : "افزودن خدمت جانبی جدید"}</h3>

      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="form-grid">
        <div className="field form-span-full">
          <label htmlFor="extra-name">نام خدمت</label>
          <input
            id="extra-name"
            required
            maxLength={200}
            placeholder="مثلاً راکت، توپ، مربی خصوصی"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="extra-pricing-type">نحوه قیمت‌گذاری</label>
          <select
            id="extra-pricing-type"
            value={pricingType}
            onChange={(event) => setPricingType(Number(event.target.value))}
          >
            {EXTRA_PRICING_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="extra-price">قیمت (تومان)</label>
          <input
            id="extra-price"
            type="number"
            dir="ltr"
            required
            min={EXTRA_PRICE_LIMITS.min}
            max={EXTRA_PRICE_LIMITS.max}
            step={1}
            value={price}
            onChange={(event) => setPrice(event.target.value)}
          />
        </div>

        <div className="field form-span-full">
          <label htmlFor="extra-description">توضیحات</label>
          <textarea
            id="extra-description"
            maxLength={2000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>
      </div>

      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={isSaving}>
          {isSaving ? "در حال ذخیره…" : "ذخیره خدمت"}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={isSaving}>
          انصراف
        </button>
      </div>
    </form>
  );
}

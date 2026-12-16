"use client";

import { useState, type FormEvent } from "react";
import { ImageUploader } from "@/components/ui/image-uploader";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiMutate } from "@/lib/fetcher";
import {
  MAX_COURT_IMAGES,
  MAX_FEATURES,
  imageUrlsInOrder,
  isImageRef,
  joinListInput,
  parseListInput,
} from "@/lib/owner";
import type { CourtManage } from "@/lib/types";

type CourtFormProps = {
  clubId: number;
  court: CourtManage | null;
  onSaved: (message: string) => Promise<void>;
  onCancel: () => void;
};

function findValidationError(hourlyRate: number, minimumPayment: number, features: string[], imageUrls: string[]) {
  if (!(hourlyRate > 0)) return "قیمت ساعتی باید بیشتر از صفر باشد.";
  if (!(minimumPayment >= 0)) return "حداقل پیش‌پرداخت نمی‌تواند منفی باشد.";
  if (features.length > MAX_FEATURES) return `حداکثر ${MAX_FEATURES} امکانات می‌توانید ثبت کنید.`;
  if (imageUrls.length > MAX_COURT_IMAGES) return `حداکثر ${MAX_COURT_IMAGES} عکس می‌توانید ثبت کنید.`;
  if (imageUrls.some((url) => !isImageRef(url))) return "نشانی یکی از عکس‌ها معتبر نیست.";
  return null;
}

export function CourtForm({ clubId, court, onSaved, onCancel }: CourtFormProps) {
  const [name, setName] = useState(court?.name ?? "");
  const [description, setDescription] = useState(court?.description ?? "");
  const [hourlyRate, setHourlyRate] = useState(court ? String(court.hourlyRate) : "");
  const [minimumBookingPayment, setMinimumBookingPayment] = useState(
    court ? String(court.minimumBookingPayment) : "0",
  );
  const [featuresText, setFeaturesText] = useState(joinListInput(court?.features ?? []));
  const [imageUrls, setImageUrls] = useState<string[]>(() => (court ? imageUrlsInOrder(court.images) : []));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const rate = Number(hourlyRate);
    const minimum = Number(minimumBookingPayment);
    const features = parseListInput(featuresText);

    const validationError = findValidationError(rate, minimum, features, imageUrls);
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsSaving(true);
    setError(null);
    const payload = {
      name: name.trim(),
      description: description.trim() || null,
      hourlyRate: rate,
      minimumBookingPayment: minimum,
      features,
      imageUrls,
    };

    try {
      if (court) {
        await apiMutate(`clubs/${clubId}/courts/${court.id}`, payload, "PUT");
        await onSaved("تغییرات زمین ذخیره شد.");
      } else {
        await apiMutate(`clubs/${clubId}/courts`, payload);
        await onSaved("زمین جدید ثبت شد.");
      }
    } catch (caught) {
      setError(errorMessage(caught));
      setIsSaving(false);
    }
  };

  return (
    <form className="panel form-stack" onSubmit={handleSubmit}>
      <h2 className="h4">{court ? "ویرایش زمین" : "افزودن زمین جدید"}</h2>

      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="form-grid">
        <div className="field form-span-full">
          <label htmlFor="court-name">نام زمین</label>
          <input
            id="court-name"
            required
            maxLength={200}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="court-hourly-rate">قیمت هر ساعت (تومان)</label>
          <input
            id="court-hourly-rate"
            type="number"
            dir="ltr"
            required
            min={1}
            value={hourlyRate}
            onChange={(event) => setHourlyRate(event.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="court-minimum-payment">حداقل پیش‌پرداخت (تومان)</label>
          <input
            id="court-minimum-payment"
            type="number"
            dir="ltr"
            min={0}
            value={minimumBookingPayment}
            onChange={(event) => setMinimumBookingPayment(event.target.value)}
          />
        </div>

        <div className="field form-span-full">
          <label htmlFor="court-features">امکانات زمین</label>
          <input
            id="court-features"
            value={featuresText}
            placeholder="سقف دار، نورپردازی، چمن مصنوعی"
            onChange={(event) => setFeaturesText(event.target.value)}
          />
          <span className="muted small">با «، » یا ویرگول از هم جدا کنید.</span>
        </div>

        <div className="field form-span-full">
          <label htmlFor="court-description">توضیحات</label>
          <textarea
            id="court-description"
            maxLength={2000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>
      </div>

      <div className="form-span-full">
        <ImageUploader
          kind="court"
          idPrefix="court"
          label="عکس‌های زمین"
          value={imageUrls}
          max={MAX_COURT_IMAGES}
          onChange={setImageUrls}
        />
      </div>

      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={isSaving}>
          {isSaving ? "در حال ذخیره…" : "ذخیره زمین"}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={isSaving}>
          انصراف
        </button>
      </div>
    </form>
  );
}

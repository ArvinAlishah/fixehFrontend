"use client";

import { useState, type FormEvent } from "react";
import useSWR from "swr";
import { ImageUploader } from "@/components/ui/image-uploader";
import { TomanInput } from "@/components/ui/toman-input";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import {
  MAX_COURT_IMAGES,
  MAX_FEATURES,
  imageUrlsInOrder,
  isImageRef,
  joinListInput,
  parseListInput,
} from "@/lib/owner";
import type { CourtManage, Sport } from "@/lib/types";

type CourtFormProps = {
  clubId: number;
  court: CourtManage | null;
  onSaved: (message: string) => Promise<void>;
  onCancel: () => void;
};

function findValidationError(
  hourlyRate: number,
  minimumPayment: number,
  features: string[],
  imageUrls: string[],
  sportId: number,
) {
  if (!(sportId > 0)) return "رشته ورزشی را انتخاب کنید.";
  if (!(hourlyRate > 0)) return "قیمت ساعتی باید بیشتر از صفر باشد.";
  if (minimumPayment > hourlyRate) return "حداقل پیش‌پرداخت نمی‌تواند از قیمت ساعتی بیشتر باشد.";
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
  const [sportId, setSportId] = useState(court?.sportId ?? 1);
  const [isIndoor, setIsIndoor] = useState(court?.isIndoor ?? false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: sports, error: sportsError } = useSWR<Sport[]>(proxyPath("sports"), apiFetcher, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });
  const sportOptions = sports ?? [];
  const currentSportMissing =
    sportOptions.length > 0 && !sportOptions.some((sport) => sport.id === sportId);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const rate = Number(hourlyRate);
    const minimum = Number(minimumBookingPayment);
    const features = parseListInput(featuresText);

    const validationError = findValidationError(rate, minimum, features, imageUrls, sportId);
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
      sportId,
      isIndoor,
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
          <label htmlFor="court-sport">رشته ورزشی</label>
          <select
            id="court-sport"
            required
            value={sportId}
            onChange={(event) => setSportId(Number(event.target.value))}
          >
            {currentSportMissing ? (
              <option value={sportId}>{court?.sportName ?? "رشته فعلی"}</option>
            ) : null}
            {sportOptions.length === 0 && !sportsError ? (
              <option value={sportId}>{court?.sportName ?? "پدل"}</option>
            ) : null}
            {sportOptions.map((sport) => (
              <option key={sport.id} value={sport.id}>{sport.name}</option>
            ))}
          </select>
          {sportsError ? (
            <span className="small admin-error" role="alert">دریافت رشته‌های ورزشی ناموفق بود.</span>
          ) : null}
        </div>

        <div className="field">
          <label htmlFor="court-indoor">نوع زمین</label>
          <select
            id="court-indoor"
            value={isIndoor ? "indoor" : "outdoor"}
            onChange={(event) => setIsIndoor(event.target.value === "indoor")}
          >
            <option value="outdoor">روباز</option>
            <option value="indoor">سرپوشیده</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="court-hourly-rate">قیمت هر ساعت</label>
          <TomanInput id="court-hourly-rate" value={hourlyRate} onChange={setHourlyRate} min={1} />
        </div>

        <div className="field">
          <label htmlFor="court-minimum-payment">حداقل پیش‌پرداخت</label>
          <TomanInput id="court-minimum-payment" value={minimumBookingPayment} onChange={setMinimumBookingPayment} min={0} />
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

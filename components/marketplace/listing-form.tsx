"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CityPicker } from "@/components/city-select";
import { Notice } from "@/components/notice";
import { ImageUploader } from "@/components/ui/image-uploader";
import { ApiError, errorMessage } from "@/lib/errors";
import { apiMutate } from "@/lib/fetcher";
import {
  LISTING_MAX_IMAGES,
  LISTING_TYPE_OPTIONS,
  ListingType,
  isClubShare,
  showsAreaFields,
  showsCourtsCount,
  type ListingRevisionAccepted,
  type SellerListingDetail,
  type ListingUpsertPayload,
} from "@/lib/marketplace-seller";
import "./marketplace-seller.css";

type ListingFormProps = {
  /** برای حالت ویرایش؛ خالی یعنی ثبت آگهی جدید */
  initial?: SellerListingDetail;
  /** پس از ذخیره‌ی موفق صدا زده می‌شود؛ اگر داده نشود به «آگهی‌های من» برمی‌گردیم */
  onSaved?: (message: string) => void | Promise<void>;
};

function parseOptionalNumber(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseRequiredNumber(value: string): number | null {
  const parsed = parseOptionalNumber(value);
  return parsed === null || parsed <= 0 ? null : parsed;
}

export function ListingForm({ initial, onSaved }: ListingFormProps) {
  const router = useRouter();
  const [type, setType] = useState<number>(initial?.type ?? ListingType.CourtForSale);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [provinceId, setProvinceId] = useState<number | null>(null);
  const [cityId, setCityId] = useState<number | null>(initial?.cityId ?? null);
  const [price, setPrice] = useState(initial ? String(initial.price) : "");
  const [isNegotiable, setIsNegotiable] = useState(initial?.isNegotiable ?? true);
  const [address, setAddress] = useState(initial?.address ?? "");
  const [area, setArea] = useState(initial?.areaSquareMeters != null ? String(initial.areaSquareMeters) : "");
  const [courtsCount, setCourtsCount] = useState(initial?.courtsCount != null ? String(initial.courtsCount) : "");
  const [sharePercent, setSharePercent] = useState(initial?.sharePercent != null ? String(initial.sharePercent) : "");
  const [imageUrls, setImageUrls] = useState<string[]>(initial?.imageUrls ?? []);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kycBlocked, setKycBlocked] = useState(false);

  const isEdit = Boolean(initial);
  const needsShare = isClubShare(type);

  function validate(): string | null {
    if (title.trim() === "") return "عنوان آگهی را وارد کنید.";
    if (cityId === null) return "شهر آگهی را انتخاب کنید.";
    const priceValue = parseRequiredNumber(price);
    if (priceValue === null) return "قیمت معتبر وارد کنید (بزرگ‌تر از صفر).";
    if (needsShare) {
      const share = parseRequiredNumber(sharePercent);
      if (share === null || share < 0.01 || share > 100) return "درصد سهم باید بین ۰٫۰۱ و ۱۰۰ باشد.";
    }
    if (imageUrls.length > LISTING_MAX_IMAGES) return `حداکثر ${LISTING_MAX_IMAGES} عکس مجاز است.`;
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    const payload: ListingUpsertPayload = {
      type,
      title: title.trim(),
      description: description.trim() === "" ? null : description.trim(),
      price: Number(price.trim()),
      isNegotiable,
      cityId: cityId as number,
      address: address.trim() === "" ? null : address.trim(),
      areaSquareMeters: showsAreaFields(type) ? parseRequiredNumber(area) : null,
      courtsCount: showsCourtsCount(type) ? parseRequiredNumber(courtsCount) : null,
      sharePercent: needsShare ? Number(sharePercent.trim()) : null,
      imageUrls,
    };

    setIsSaving(true);
    setError(null);
    setKycBlocked(false);
    try {
      let revisionMessage: string | null = null;
      if (initial) {
        // آگهی منتشرشده: ۲۰۲ = درخواست ویرایش در انتظار تأیید؛ پیش‌نویس/ردشده: ۲۰۴
        const result = await apiMutate<ListingRevisionAccepted | undefined>(`listings/${initial.id}`, payload, "PUT");
        revisionMessage = result?.message ?? null;
      } else {
        await apiMutate<unknown>("listings", payload);
      }

      const message = revisionMessage
        ?? (initial
          ? "تغییرات آگهی ذخیره شد."
          : "آگهی به‌عنوان پیش‌نویس ثبت شد. برای بررسی و انتشار، آن را ارسال کنید.");

      if (onSaved) {
        await onSaved(message);
      } else {
        router.push("/marketplace/mine");
      }
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === "KYC_REQUIRED") {
        setKycBlocked(true);
        setError(null);
      } else {
        setError(errorMessage(caught));
      }
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form className="seller-form panel form-stack" onSubmit={handleSubmit} noValidate>
      {kycBlocked ? (
        <Notice tone="error">
          ثبت آگهی نیازمند تأیید هویت است. ابتدا از <Link href="/profile">پروفایل</Link> مدارک احراز هویت خود را ثبت کنید؛ پس از تأیید می‌توانید آگهی بگذارید.
        </Notice>
      ) : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="form-grid">
        <div className="field">
          <label htmlFor="listing-type">نوع آگهی</label>
          <select
            id="listing-type"
            value={type}
            onChange={(event) => {
              const nextType = Number(event.target.value);
              setType(nextType);
              if (!isClubShare(nextType)) setSharePercent("");
            }}
          >
            {LISTING_TYPE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="listing-title">عنوان آگهی</label>
          <input
            id="listing-title"
            maxLength={200}
            required
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="مثلاً باشگاه پدل ۴ زمینی، سعادت‌آباد"
          />
        </div>

        {initial ? (
          <div className="field seller-span-full">
            <span className="legend" id="listing-city-current-label">شهر</span>
            <p className="seller-city-current" aria-labelledby="listing-city-current-label">
              <span>{initial.cityName}</span>
              <span className="muted small">برای تغییر شهر، استان و شهر جدید را از پایین انتخاب کنید.</span>
            </p>
            <CityPicker
              idPrefix="listing"
              provinceId={provinceId}
              cityId={provinceId === null ? null : cityId}
              onProvinceChange={(id) => {
                setProvinceId(id);
                setCityId(null);
              }}
              onCityChange={(id) => setCityId(id)}
              provinceEmptyLabel="انتخاب استان (برای تغییر)"
              cityEmptyLabel="انتخاب شهر جدید"
            />
          </div>
        ) : (
          <CityPicker
            idPrefix="listing"
            provinceId={provinceId}
            cityId={cityId}
            onProvinceChange={(id) => {
              setProvinceId(id);
              setCityId(null);
            }}
            onCityChange={setCityId}
            required
          />
        )}

        <div className="field">
          <label htmlFor="listing-price">قیمت (تومان)</label>
          <input
            id="listing-price"
            type="number"
            dir="ltr"
            required
            min={1}
            step={1}
            inputMode="numeric"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            placeholder="مثلاً ۲٬۵۰۰٬۰۰۰٬۰۰۰"
          />
        </div>

        <div className="field">
          <span className="legend" id="listing-negotiable-label">مذاکره روی قیمت</span>
          <label className="seller-check" htmlFor="listing-negotiable">
            <input
              id="listing-negotiable"
              type="checkbox"
              checked={isNegotiable}
              onChange={(event) => setIsNegotiable(event.target.checked)}
            />
            قیمت قابل مذاکره است
          </label>
        </div>

        {showsAreaFields(type) ? (
          <div className="field">
            <label htmlFor="listing-area">متراژ (متر مربع)</label>
            <input
              id="listing-area"
              type="number"
              dir="ltr"
              min={1}
              max={1000000}
              inputMode="numeric"
              value={area}
              onChange={(event) => setArea(event.target.value)}
              placeholder="مثلاً ۱۲۰۰"
            />
          </div>
        ) : null}

        {showsCourtsCount(type) ? (
          <div className="field">
            <label htmlFor="listing-courts">تعداد زمین</label>
            <input
              id="listing-courts"
              type="number"
              dir="ltr"
              min={1}
              max={1000}
              inputMode="numeric"
              value={courtsCount}
              onChange={(event) => setCourtsCount(event.target.value)}
              placeholder="مثلاً ۴"
            />
          </div>
        ) : null}

        {needsShare ? (
          <div className="field">
            <label htmlFor="listing-share">درصد سهم (٪)</label>
            <input
              id="listing-share"
              type="number"
              dir="ltr"
              required
              min={0.01}
              max={100}
              step={0.01}
              inputMode="decimal"
              value={sharePercent}
              onChange={(event) => setSharePercent(event.target.value)}
              placeholder="مثلاً ۲۵"
            />
            <span className="muted small">فروش سهم باشگاه فقط با تعیین درصد سهم ممکن است.</span>
          </div>
        ) : null}

        <div className="field seller-span-full">
          <label htmlFor="listing-address">آدرس</label>
          <input
            id="listing-address"
            maxLength={500}
            value={address}
            onChange={(event) => setAddress(event.target.value)}
            placeholder="خیابان، محله و نشانی ملک"
          />
        </div>

        <div className="field seller-span-full">
          <label htmlFor="listing-description">توضیحات</label>
          <textarea
            id="listing-description"
            maxLength={2000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="شرح ملک، امکانات و شرایط فروش"
          />
        </div>
      </div>

      <ImageUploader
        kind="listing"
        idPrefix="listing"
        label="عکس‌های آگهی"
        value={imageUrls}
        max={LISTING_MAX_IMAGES}
        onChange={setImageUrls}
      />

      <p className="muted small">
        آگهی ابتدا به‌صورت پیش‌نویس ذخیره می‌شود؛ پس از افزودن حداقل یک عکس می‌توانید آن را برای بررسی ارسال کنید.
      </p>

      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={isSaving}>
          {isSaving ? "در حال ذخیره…" : isEdit ? "ذخیره تغییرات" : "ثبت آگهی"}
        </button>
      </div>
    </form>
  );
}

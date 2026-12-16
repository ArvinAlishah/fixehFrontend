"use client";

import { useState, type FormEvent } from "react";
import { ImageUploader } from "@/components/ui/image-uploader";
import { CityPicker } from "@/components/city-select";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiMutate } from "@/lib/fetcher";
import {
  MAX_CLUB_IMAGES,
  MAX_TAGS,
  imageUrlsInOrder,
  isImageRef,
  joinListInput,
  parseListInput,
  parseOptionalNumber,
} from "@/lib/owner";
import type { ClubDetail } from "@/lib/types";

type ClubFormProps = {
  club: ClubDetail | null;
  onSaved: (message: string) => Promise<void>;
};

type ClubDraft = {
  cityId: number | null;
  imageUrls: string[];
  tags: string[];
  latitude: number | null;
  longitude: number | null;
};

function findValidationError(draft: ClubDraft): string | null {
  if (draft.cityId === null) return "شهر باشگاه را انتخاب کنید.";
  if (draft.imageUrls.length > MAX_CLUB_IMAGES) return `حداکثر ${MAX_CLUB_IMAGES} عکس می‌توانید ثبت کنید.`;
  if (draft.imageUrls.some((url) => !isImageRef(url))) return "نشانی یکی از عکس‌ها معتبر نیست.";
  if (draft.tags.length > MAX_TAGS) return `حداکثر ${MAX_TAGS} امکانات می‌توانید ثبت کنید.`;
  if ((draft.latitude === null) !== (draft.longitude === null)) {
    return "برای نمایش روی نقشه، هر دو مقدار عرض و طول جغرافیایی را وارد کنید.";
  }
  return null;
}

export function ClubForm({ club, onSaved }: ClubFormProps) {
  const [provinceId, setProvinceId] = useState<number | null>(null);
  const [cityId, setCityId] = useState<number | null>(club?.cityId ?? null);
  const [name, setName] = useState(club?.name ?? "");
  const [description, setDescription] = useState(club?.description ?? "");
  const [establishmentYear, setEstablishmentYear] = useState(club ? String(club.establishmentYear) : "");
  const [address, setAddress] = useState(club?.address ?? "");
  const [phoneNumber, setPhoneNumber] = useState(club?.phoneNumber ?? "");
  const [latitude, setLatitude] = useState(club?.latitude?.toString() ?? "");
  const [longitude, setLongitude] = useState(club?.longitude?.toString() ?? "");
  const [tagsText, setTagsText] = useState(joinListInput(club?.tags ?? []));
  const [imageUrls, setImageUrls] = useState<string[]>(() => (club ? imageUrlsInOrder(club.images) : []));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const draft: ClubDraft = {
      cityId,
      imageUrls,
      tags: parseListInput(tagsText),
      latitude: parseOptionalNumber(latitude),
      longitude: parseOptionalNumber(longitude),
    };

    const validationError = findValidationError(draft);
    if (validationError || cityId === null) {
      setError(validationError);
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      await apiMutate(
        club ? `clubs/${club.id}` : "clubs",
        {
          name: name.trim(),
          description: description.trim() || null,
          establishmentYear: Number(establishmentYear),
          cityId,
          address: address.trim() || null,
          phoneNumber: phoneNumber.trim() || null,
          latitude: draft.latitude,
          longitude: draft.longitude,
          imageUrls,
          tags: draft.tags,
        },
        club ? "PUT" : "POST",
      );
      await onSaved(
        club
          ? "اطلاعات باشگاه ذخیره شد."
          : "باشگاه ثبت شد. برای نمایش در سایت، آن را برای بررسی ارسال کنید.",
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form className="panel form-stack" onSubmit={handleSubmit}>
      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="form-grid">
        <div className="field form-span-full">
          <label htmlFor="club-name">نام باشگاه</label>
          <input
            id="club-name"
            required
            maxLength={200}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="club-establishment-year">سال تأسیس</label>
          <input
            id="club-establishment-year"
            type="number"
            dir="ltr"
            required
            min={1300}
            max={1600}
            value={establishmentYear}
            onChange={(event) => setEstablishmentYear(event.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="club-phone">شماره تماس</label>
          <input
            id="club-phone"
            type="tel"
            dir="ltr"
            maxLength={20}
            value={phoneNumber}
            onChange={(event) => setPhoneNumber(event.target.value)}
          />
        </div>

        {club ? (
          <div className="field-static form-span-full">
            <span>شهر</span>
            <p>{club.cityName}</p>
            <p className="muted small">برای تغییر شهر باشگاه با پشتیبانی تماس بگیرید.</p>
          </div>
        ) : (
          <CityPicker
            idPrefix="club"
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

        <div className="field form-span-full">
          <label htmlFor="club-address">آدرس</label>
          <input
            id="club-address"
            maxLength={500}
            value={address}
            onChange={(event) => setAddress(event.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="club-latitude">عرض جغرافیایی</label>
          <input
            id="club-latitude"
            type="number"
            dir="ltr"
            step="any"
            value={latitude}
            onChange={(event) => setLatitude(event.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="club-longitude">طول جغرافیایی</label>
          <input
            id="club-longitude"
            type="number"
            dir="ltr"
            step="any"
            value={longitude}
            onChange={(event) => setLongitude(event.target.value)}
          />
        </div>

        <div className="field form-span-full">
          <label htmlFor="club-description">درباره باشگاه</label>
          <textarea
            id="club-description"
            maxLength={2000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>

        <div className="field form-span-full">
          <label htmlFor="club-tags">امکانات</label>
          <input
            id="club-tags"
            value={tagsText}
            placeholder="پارکینگ، رختکن، فروشگاه"
            onChange={(event) => setTagsText(event.target.value)}
          />
          <span className="muted small">با «، » یا ویرگول از هم جدا کنید.</span>
        </div>
      </div>

      <div className="form-span-full">
        <ImageUploader
          kind="club"
          idPrefix="club"
          label="عکس‌های باشگاه"
          value={imageUrls}
          max={MAX_CLUB_IMAGES}
          onChange={setImageUrls}
        />
      </div>

      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={isSaving}>
          {isSaving ? "در حال ذخیره…" : club ? "ذخیره تغییرات" : "ثبت باشگاه"}
        </button>
      </div>
    </form>
  );
}

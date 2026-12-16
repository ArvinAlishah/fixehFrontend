"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CityPicker } from "./city-select";
import { Notice } from "./notice";
import { errorMessage, readApiError } from "@/lib/errors";
import { safeNextPath } from "@/lib/navigation";
import { GENDER_OPTIONS } from "@/lib/labels";

type RegisterFormProps = { nextPath: string };

export function RegisterForm({ nextPath }: RegisterFormProps) {
  const router = useRouter();
  const [provinceId, setProvinceId] = useState<number | null>(null);
  const [cityId, setCityId] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (cityId === null) {
      setError("لطفاً شهر محل سکونت را انتخاب کنید.");
      return;
    }

    const formData = new FormData(event.currentTarget);
    formData.set("cityId", String(cityId));

    setIsSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/register", { method: "POST", body: formData });
      if (!response.ok) throw await readApiError(response);
      router.replace(safeNextPath(nextPath));
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
      setIsSubmitting(false);
    }
  }

  return (
    <form className="form-stack" onSubmit={handleSubmit}>
      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="form-grid">
        <div className="field">
          <label htmlFor="register-name">نام</label>
          <input id="register-name" name="name" autoComplete="given-name" maxLength={100} required />
        </div>
        <div className="field">
          <label htmlFor="register-last-name">نام خانوادگی</label>
          <input id="register-last-name" name="lastName" autoComplete="family-name" maxLength={100} required />
        </div>
      </div>

      <div className="field">
        <label htmlFor="register-mobile">شماره موبایل</label>
        <input
          id="register-mobile"
          name="mobile"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          dir="ltr"
          placeholder="09123456789"
          pattern="09[0-9]{9}"
          required
        />
      </div>

      <div className="field">
        <label htmlFor="register-password">رمز عبور</label>
        <input
          id="register-password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={100}
          required
          aria-describedby="register-password-hint"
        />
        <span id="register-password-hint" className="muted small">
          حداقل ۸ کاراکتر
        </span>
      </div>

      <fieldset className="radio-group">
        <legend className="legend">جنسیت</legend>
        {GENDER_OPTIONS.map((option) => (
          <label key={option.value} className="radio">
            <input type="radio" name="gender" value={option.value} required />
            {option.label}
          </label>
        ))}
      </fieldset>

      <div className="form-grid">
        <CityPicker
          idPrefix="register"
          required
          provinceId={provinceId}
          cityId={cityId}
          onProvinceChange={(nextProvinceId) => {
            setProvinceId(nextProvinceId);
            setCityId(null);
          }}
          onCityChange={setCityId}
        />
      </div>

      <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={isSubmitting}>
        {isSubmitting ? "در حال ثبت‌نام…" : "ساخت حساب کاربری"}
      </button>
    </form>
  );
}

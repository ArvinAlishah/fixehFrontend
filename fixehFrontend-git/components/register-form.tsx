"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { CityPicker } from "./city-select";
import { Notice } from "./notice";
import { mergeGuestCart } from "@/lib/cart";
import { errorMessage, readApiError } from "@/lib/errors";
import { safeNextPath } from "@/lib/navigation";
import { GENDER_OPTIONS } from "@/lib/labels";
import { validateMobile, validatePassword, validateRequired } from "@/lib/validation";

type RegisterFormProps = { nextPath: string };

type RegisterFieldErrors = {
  name?: string;
  lastName?: string;
  mobile?: string;
  password?: string;
  gender?: string;
  province?: string;
  city?: string;
};

function validateRegisterPassword(value: string): string | null {
  const requiredError = validatePassword(value);
  if (requiredError) return requiredError;
  if (value.length < 8) return "رمز عبور باید حداقل ۸ کاراکتر باشد.";
  return null;
}

export function RegisterForm({ nextPath }: RegisterFormProps) {
  const router = useRouter();
  const [provinceId, setProvinceId] = useState<number | null>(null);
  const [cityId, setCityId] = useState<number | null>(null);
  const [fieldErrors, setFieldErrors] = useState<RegisterFieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setFieldError(field: keyof RegisterFieldErrors, message: string | null) {
    setFieldErrors((prev) => {
      if (!message && !prev[field]) return prev;
      return { ...prev, [field]: message ?? undefined };
    });
  }

  function clearFieldError(field: keyof RegisterFieldErrors) {
    setFieldError(field, null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "");
    const lastName = String(formData.get("lastName") ?? "");
    const mobile = String(formData.get("mobile") ?? "");
    const password = String(formData.get("password") ?? "");

    const nextErrors: RegisterFieldErrors = {};
    const nameError = validateRequired(name, "نام را وارد کنید.");
    if (nameError) nextErrors.name = nameError;
    const lastNameError = validateRequired(lastName, "نام خانوادگی را وارد کنید.");
    if (lastNameError) nextErrors.lastName = lastNameError;
    const mobileError = validateMobile(mobile);
    if (mobileError) nextErrors.mobile = mobileError;
    const passwordError = validateRegisterPassword(password);
    if (passwordError) nextErrors.password = passwordError;
    if (!formData.get("gender")) nextErrors.gender = "جنسیت را انتخاب کنید.";
    if (provinceId === null) nextErrors.province = "استان را انتخاب کنید.";
    else if (cityId === null) nextErrors.city = "لطفاً شهر محل سکونت را انتخاب کنید.";

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || cityId === null) return;

    formData.set("cityId", String(cityId));

    setIsSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/register", { method: "POST", body: formData });
      if (!response.ok) throw await readApiError(response);
      try {
        await mergeGuestCart();
      } catch {
        // ادغام سبد مهمان نباید ثبت‌نام کاربر را متوقف کند.
      }
      router.replace(safeNextPath(nextPath));
      router.refresh();
    } catch (caught) {
      setError(errorMessage(caught));
      setIsSubmitting(false);
    }
  }

  return (
    <form className="form-stack" onSubmit={handleSubmit} noValidate>
      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="form-grid">
        <div className="field">
          <label htmlFor="register-name">نام</label>
          <input
            id="register-name"
            name="name"
            autoComplete="given-name"
            maxLength={100}
            required
            aria-invalid={fieldErrors.name ? true : undefined}
            aria-describedby={fieldErrors.name ? "register-name-error" : undefined}
            onBlur={(event) =>
              setFieldError("name", validateRequired(event.currentTarget.value, "نام را وارد کنید."))
            }
            onChange={() => clearFieldError("name")}
          />
          {fieldErrors.name ? (
            <span id="register-name-error" className="field-error" role="alert">
              {fieldErrors.name}
            </span>
          ) : null}
        </div>
        <div className="field">
          <label htmlFor="register-last-name">نام خانوادگی</label>
          <input
            id="register-last-name"
            name="lastName"
            autoComplete="family-name"
            maxLength={100}
            required
            aria-invalid={fieldErrors.lastName ? true : undefined}
            aria-describedby={fieldErrors.lastName ? "register-last-name-error" : undefined}
            onBlur={(event) =>
              setFieldError(
                "lastName",
                validateRequired(event.currentTarget.value, "نام خانوادگی را وارد کنید."),
              )
            }
            onChange={() => clearFieldError("lastName")}
          />
          {fieldErrors.lastName ? (
            <span id="register-last-name-error" className="field-error" role="alert">
              {fieldErrors.lastName}
            </span>
          ) : null}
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
          aria-invalid={fieldErrors.mobile ? true : undefined}
          aria-describedby={fieldErrors.mobile ? "register-mobile-error" : undefined}
          onBlur={(event) => setFieldError("mobile", validateMobile(event.currentTarget.value))}
          onChange={() => clearFieldError("mobile")}
        />
        {fieldErrors.mobile ? (
          <span id="register-mobile-error" className="field-error" role="alert">
            {fieldErrors.mobile}
          </span>
        ) : null}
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
          aria-invalid={fieldErrors.password ? true : undefined}
          aria-describedby={
            fieldErrors.password
              ? "register-password-hint register-password-error"
              : "register-password-hint"
          }
          onBlur={(event) =>
            setFieldError("password", validateRegisterPassword(event.currentTarget.value))
          }
          onChange={() => clearFieldError("password")}
        />
        <span id="register-password-hint" className="muted small">
          حداقل ۸ کاراکتر
        </span>
        {fieldErrors.password ? (
          <span id="register-password-error" className="field-error" role="alert">
            {fieldErrors.password}
          </span>
        ) : null}
      </div>

      <fieldset className="radio-group">
        <legend className="legend">جنسیت</legend>
        {GENDER_OPTIONS.map((option) => (
          <label key={option.value} className="radio">
            <input
              type="radio"
              name="gender"
              value={option.value}
              required
              onChange={() => clearFieldError("gender")}
              onBlur={(event) => {
                if (!event.currentTarget.form?.querySelector('input[name="gender"]:checked')) {
                  setFieldError("gender", "جنسیت را انتخاب کنید.");
                }
              }}
            />
            {option.label}
          </label>
        ))}
        {fieldErrors.gender ? (
          <span className="field-error" role="alert">
            {fieldErrors.gender}
          </span>
        ) : null}
      </fieldset>

      <div className="form-grid">
        <CityPicker
          idPrefix="register"
          required
          provinceId={provinceId}
          cityId={cityId}
          provinceError={fieldErrors.province}
          cityError={fieldErrors.city}
          onProvinceBlur={() =>
            setFieldError("province", provinceId === null ? "استان را انتخاب کنید." : null)
          }
          onCityBlur={() =>
            setFieldError(
              "city",
              cityId === null ? "لطفاً شهر محل سکونت را انتخاب کنید." : null,
            )
          }
          onProvinceChange={(nextProvinceId) => {
            setProvinceId(nextProvinceId);
            setCityId(null);
            setFieldError("province", nextProvinceId === null ? "استان را انتخاب کنید." : null);
            clearFieldError("city");
          }}
          onCityChange={(nextCityId) => {
            setCityId(nextCityId);
            setFieldError(
              "city",
              nextCityId === null ? "لطفاً شهر محل سکونت را انتخاب کنید." : null,
            );
          }}
        />
      </div>

      <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={isSubmitting}>
        {isSubmitting ? "در حال ثبت‌نام…" : "ساخت حساب کاربری"}
      </button>
    </form>
  );
}

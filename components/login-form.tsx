"use client";

import { useState, type FormEvent } from "react";
import { Notice } from "./notice";
import { mergeGuestCart } from "@/lib/cart";
import { errorMessage, readApiError } from "@/lib/errors";
import { postAuthPath } from "@/lib/navigation";
import { roleLabel } from "@/lib/labels";
import { validateMobile, validatePassword } from "@/lib/validation";
import type { AuthClientResponse } from "@/lib/types";

type LoginFormProps = { nextPath: string };

type PendingRoleSelection = { ticket: string; roles: string[] };
type LoginFieldErrors = { mobile?: string; password?: string };

async function postAuth(url: string, body: unknown): Promise<AuthClientResponse> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw await readApiError(response);
  return (await response.json()) as AuthClientResponse;
}

export function LoginForm({ nextPath }: LoginFormProps) {
  const [fieldErrors, setFieldErrors] = useState<LoginFieldErrors>({});
  const [pendingRoles, setPendingRoles] = useState<PendingRoleSelection | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ورودی‌ها کنترل‌نشده‌اند: اگر کاربر قبل از hydration تایپ کند، مقدارش پاک نمی‌شود.
  function readCredentials(form: HTMLFormElement) {
    const mobile = form.elements.namedItem("mobile");
    const password = form.elements.namedItem("password");
    return {
      mobile: mobile instanceof HTMLInputElement ? mobile.value : "",
      password: password instanceof HTMLInputElement ? password.value : "",
    };
  }

  async function finishSignIn(role?: string | null) {
    try {
      await mergeGuestCart();
    } catch {
      // ادغام سبد مهمان نباید ورود کاربر را متوقف کند؛ اقلام محلی حفظ می‌شوند.
    }
    // بارگذاری کامل، کوکی تازه را به‌عنوان نشست جدید در Server Components می‌خواند.
    window.location.replace(postAuthPath(nextPath, role));
  }

  function validateCredentials(form: HTMLFormElement): boolean {
    const { mobile, password } = readCredentials(form);
    const nextErrors: LoginFieldErrors = {
      mobile: validateMobile(mobile) ?? undefined,
      password: validatePassword(password) ?? undefined,
    };
    setFieldErrors(nextErrors);
    return !nextErrors.mobile && !nextErrors.password;
  }

  async function handleCredentials(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = event.currentTarget;
    if (!validateCredentials(form)) return;
    setIsSubmitting(true);
    try {
      const { mobile, password } = readCredentials(form);
      const result = await postAuth("/api/auth/login", { mobile, password });
      if (result.requiresRoleSelection && result.ticket) {
        setPendingRoles({ ticket: result.ticket, roles: result.roles });
        setIsSubmitting(false);
        return;
      }
      await finishSignIn(result.role);
    } catch (caught) {
      setError(errorMessage(caught));
      setIsSubmitting(false);
    }
  }

  async function handleRoleSelection(role: string) {
    if (!pendingRoles) return;
    setIsSubmitting(true);
    setError(null);
    try {
      await postAuth("/api/auth/select-role", { ticket: pendingRoles.ticket, role });
      await finishSignIn(role);
    } catch (caught) {
      setError(errorMessage(caught));
      setIsSubmitting(false);
    }
  }

  if (pendingRoles) {
    return (
      <div className="form-stack">
        <div className="stack-sm">
          <h2 className="h4">نقش کاربری خود را انتخاب کنید</h2>
          <p className="muted small">حساب شما چند نقش دارد. با کدام نقش وارد شوید؟</p>
        </div>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <div className="stack-sm">
          {pendingRoles.roles.map((role) => (
            <button
              key={role}
              type="button"
              className="btn btn-ghost btn-block"
              disabled={isSubmitting}
              onClick={() => handleRoleSelection(role)}
            >
              ورود با نقش {roleLabel(role)}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-block"
          disabled={isSubmitting}
          onClick={() => {
            setPendingRoles(null);
            setError(null);
          }}
        >
          بازگشت
        </button>
      </div>
    );
  }

  return (
    <form className="form-stack" onSubmit={handleCredentials} noValidate>
      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="field">
        <label htmlFor="login-mobile">شماره موبایل</label>
        <input
          id="login-mobile"
          name="mobile"
          type="tel"
          inputMode="numeric"
          autoComplete="username"
          dir="ltr"
          placeholder="09123456789"
          pattern="09[0-9]{9}"
          required
          aria-invalid={fieldErrors.mobile ? true : undefined}
          aria-describedby={fieldErrors.mobile ? "login-mobile-error" : undefined}
          onChange={() => {
            if (fieldErrors.mobile) setFieldErrors((prev) => ({ ...prev, mobile: undefined }));
          }}
          onBlur={(event) => {
            const value = event.currentTarget.value;
            setFieldErrors((prev) => ({
              ...prev,
              mobile: validateMobile(value) ?? undefined,
            }));
          }}
        />
        {fieldErrors.mobile ? (
          <span id="login-mobile-error" className="field-error" role="alert">
            {fieldErrors.mobile}
          </span>
        ) : null}
      </div>

      <div className="field">
        <label htmlFor="login-password">رمز عبور</label>
        <input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={fieldErrors.password ? true : undefined}
          aria-describedby={fieldErrors.password ? "login-password-error" : undefined}
          onChange={() => {
            if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
          }}
          onBlur={(event) => {
            const value = event.currentTarget.value;
            setFieldErrors((prev) => ({
              ...prev,
              password: validatePassword(value) ?? undefined,
            }));
          }}
        />
        {fieldErrors.password ? (
          <span id="login-password-error" className="field-error" role="alert">
            {fieldErrors.password}
          </span>
        ) : null}
      </div>

      <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={isSubmitting}>
        {isSubmitting ? "در حال ورود…" : "ورود"}
      </button>
    </form>
  );
}

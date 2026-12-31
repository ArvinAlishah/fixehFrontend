"use client";

import { useState, type FormEvent } from "react";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiMutate } from "@/lib/fetcher";

// تغییر رمز از مسیر اختصاصی BFF انجام می‌شود تا توکن تازه در کوکی httpOnly بچرخد
// و هرگز به مرورگر نرسد.
export function PasswordChangeForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldError(null);
    setFeedback(null);

    if (currentPassword === "" || newPassword === "") {
      setFieldError("رمز فعلی و رمز جدید هر دو الزامی هستند.");
      return;
    }
    if (newPassword.length < 8) {
      setFieldError("رمز جدید باید دست‌کم ۸ نویسه باشد.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setFieldError("تکرار رمز جدید با رمز جدید یکسان نیست.");
      return;
    }

    setIsSaving(true);
    try {
      await apiMutate("auth/change-password", { currentPassword, newPassword }, "POST", "/api/auth");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setFeedback({ tone: "success", text: "رمز عوض شد. این دستگاه با همان حساب وارد مانده است." });
    } catch (saveError) {
      setFeedback({ tone: "error", text: errorMessage(saveError) });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form className="panel form-stack" onSubmit={handleSubmit} noValidate>
      <h2 className="h3">تغییر رمز</h2>
      <p className="muted small">با تغییر رمز، نشست‌های دیگر خارج می‌شوند و این دستگاه با حساب شما باقی می‌ماند.</p>
      {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}

      <div className="field">
        <label htmlFor="pw-current">رمز فعلی</label>
        <input
          id="pw-current"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          maxLength={100}
          onChange={(e) => setCurrentPassword(e.target.value)}
          aria-invalid={fieldError ? true : undefined}
          required
        />
      </div>
      <div className="field">
        <label htmlFor="pw-new">رمز جدید</label>
        <input
          id="pw-new"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          maxLength={100}
          onChange={(e) => setNewPassword(e.target.value)}
          aria-describedby="pw-new-hint"
          aria-invalid={fieldError ? true : undefined}
          required
        />
        <span id="pw-new-hint" className="muted small">دست‌کم ۸ نویسه.</span>
      </div>
      <div className="field">
        <label htmlFor="pw-confirm">تکرار رمز جدید</label>
        <input
          id="pw-confirm"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          maxLength={100}
          onChange={(e) => setConfirmPassword(e.target.value)}
          aria-invalid={fieldError ? true : undefined}
          required
        />
        {fieldError ? (
          <span role="alert" className="field-error">{fieldError}</span>
        ) : null}
      </div>

      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={isSaving}>
          {isSaving ? "در حال تغییر رمز…" : "تغییر رمز"}
        </button>
      </div>
    </form>
  );
}

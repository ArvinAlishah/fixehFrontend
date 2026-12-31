"use client";

import { useId, useState, type FormEvent } from "react";
import { Notice } from "@/components/notice";
import { errorMessage, readApiError } from "@/lib/errors";
import { proxyPath } from "@/lib/fetcher";
import { toPersianDigits } from "@/lib/jalali";
import type { ReviewTargetType } from "@/lib/reviews";
import "./reviews.css";

const MAX_COMMENT = 1500;
const PENDING_MESSAGE = "نظر شما ثبت شد و پس از تأیید مدیر نمایش داده می‌شود.";

type ReviewFormProps = {
  targetType: ReviewTargetType;
  targetId: number;
  targetName?: string;
  onSubmitted?: () => void;
};

export function ReviewForm({ targetType, targetId, targetName, onSubmitted, onDone }: ReviewFormProps & { onDone?: () => void }) {
  const formId = useId();
  const [rating, setRating] = useState(0);
  const [authorName, setAuthorName] = useState("");
  const [comment, setComment] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ rating?: string; authorName?: string; comment?: string }>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuccess(null);
    setError(null);
    const nextErrors: typeof fieldErrors = {};
    if (rating < 1 || rating > 5) nextErrors.rating = "ابتدا امتیاز خود را انتخاب کنید.";
    if (!authorName.trim()) nextErrors.authorName = "نام خود را وارد کنید.";
    if (comment.trim().length < 3) nextErrors.comment = "متن نظر را کامل‌تر بنویسید.";
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      const response = await fetch(proxyPath("reviews"), {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          targetType,
          targetId,
          rating,
          comment: comment.trim(),
          authorName: authorName.trim(),
          honeypot,
        }),
      });
      if (!response.ok) throw await readApiError(response);
      await response.json().catch(() => null);
      setSuccess(PENDING_MESSAGE);
      setRating(0);
      setAuthorName("");
      setComment("");
      setHoneypot("");
      onSubmitted?.();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  if (success && onDone) {
    return (
      <div className="fxr-done" role="status">
        <span aria-hidden="true">✓</span>
        <h3>نظر شما ثبت شد</h3>
        <p>{success}</p>
        <button
          type="button"
          className="fxr-submit"
          onClick={() => {
            setSuccess(null);
            onDone();
          }}
        >
          متوجه شدم
        </button>
      </div>
    );
  }

  return (
    <form className="fxr-form" onSubmit={handleSubmit} noValidate aria-labelledby={`${formId}-title`}>
      <h3 id={`${formId}-title`} className="fxr-form-title">
        ثبت نظر{targetName ? ` برای ${targetName}` : ""}
      </h3>
      <p className="fxr-form-hint">نظر شما پس از بررسی و تأیید مدیر باشگاه نمایش داده می‌شود.</p>

      {success ? <Notice tone="success">{success}</Notice> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="fxr-field">
        <span className="fxr-label" id={`${formId}-rating-label`}>
          امتیاز شما
        </span>
        <div
          className="fxr-rating-picker"
          role="radiogroup"
          aria-labelledby={`${formId}-rating-label`}
          aria-describedby={fieldErrors.rating ? `${formId}-rating-error` : undefined}
        >
          {[1, 2, 3, 4, 5].map((value) => (
            <label key={value} className={`fxr-star-option${rating >= value ? " is-active" : ""}`}>
              <input
                type="radio"
                name={`rating-${formId}`}
                value={value}
                checked={rating === value}
                aria-label={`${toPersianDigits(value)} ستاره`}
                onChange={() => {
                  setRating(value);
                  setFieldErrors((current) => ({ ...current, rating: undefined }));
                }}
              />
              <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false">
                <path
                  d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.4 6.2 20.5l1.1-6.5L2.6 9.4l6.5-.9L12 2.6z"
                  fill={rating >= value ? "currentColor" : "none"}
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
              </svg>
            </label>
          ))}
        </div>
        {fieldErrors.rating ? (
          <span id={`${formId}-rating-error`} className="field-error" role="alert">
            {fieldErrors.rating}
          </span>
        ) : null}
      </div>

      <div className="fxr-field">
        <label className="fxr-label" htmlFor={`${formId}-name`}>
          نام نمایشی
        </label>
        <input
          id={`${formId}-name`}
          name="authorName"
          className="fxr-input"
          value={authorName}
          maxLength={80}
          autoComplete="name"
          onChange={(event) => {
            setAuthorName(event.target.value);
            setFieldErrors((current) => ({ ...current, authorName: undefined }));
          }}
          aria-invalid={fieldErrors.authorName ? true : undefined}
          aria-describedby={fieldErrors.authorName ? `${formId}-name-error` : undefined}
        />
        {fieldErrors.authorName ? (
          <span id={`${formId}-name-error`} className="field-error" role="alert">
            {fieldErrors.authorName}
          </span>
        ) : null}
      </div>

      <div className="fxr-field">
        <label className="fxr-label" htmlFor={`${formId}-comment`}>
          متن نظر
        </label>
        <textarea
          id={`${formId}-comment`}
          name="comment"
          className="fxr-textarea"
          rows={4}
          maxLength={MAX_COMMENT}
          value={comment}
          onChange={(event) => {
            setComment(event.target.value);
            setFieldErrors((current) => ({ ...current, comment: undefined }));
          }}
          aria-invalid={fieldErrors.comment ? true : undefined}
          aria-describedby={fieldErrors.comment ? `${formId}-comment-error` : undefined}
        />
        <span className="fxr-counter">
          {toPersianDigits(comment.length)} / {toPersianDigits(MAX_COMMENT)}
        </span>
        {fieldErrors.comment ? (
          <span id={`${formId}-comment-error`} className="field-error" role="alert">
            {fieldErrors.comment}
          </span>
        ) : null}
      </div>

      <div className="fxr-hp" aria-hidden="true">
        <label htmlFor={`${formId}-website`}>وب‌سایت</label>
        <input
          id={`${formId}-website`}
          name="honeypot"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(event) => setHoneypot(event.target.value)}
        />
      </div>

      <div className="fxr-form-actions">
        <button type="submit" className="fxr-submit" disabled={submitting}>
          {submitting ? "در حال ارسال…" : error ? "تلاش دوباره" : "ثبت نظر"}
        </button>
      </div>
    </form>
  );
}

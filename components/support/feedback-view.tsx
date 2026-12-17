"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import useSWR, { mutate } from "swr";
import { Notice } from "@/components/notice";
import { useToast } from "@/components/toast/toast-provider";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/ui/state-views";
import { errorMessage, isUnauthorizedError } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { formatDateTime, parseApiDateTime } from "@/lib/format";

// ---------- انواع (مطابق CommunicationDtos بک‌اند) ----------

type FeedbackItem = {
  id: number;
  type: number;
  typeText: string;
  status: number;
  statusText: string;
  subject: string;
  message: string;
  adminResponse: string | null;
  createdAt: string;
  resolvedAt: string | null;
};

const FEEDBACK_TYPES: { value: number; label: string }[] = [
  { value: 1, label: "پیشنهاد" },
  { value: 2, label: "گزارش خطا" },
  { value: 3, label: "شکایت" },
];

const MY_FEEDBACK_KEY = proxyPath("feedback/me");

function feedbackStatusTone(status: number): string {
  switch (status) {
    case 1: return "warning";
    case 2: return "info";
    case 3: return "success";
    default: return "neutral";
  }
}

function FeedbackForm({ signedIn }: { signedIn: boolean }) {
  const toast = useToast();
  const [type, setType] = useState<number>(1);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ subject?: string; message?: string }>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: { subject?: string; message?: string } = {};
    if (subject.trim() === "") nextErrors.subject = "موضوع را وارد کنید.";
    if (message.trim() === "") nextErrors.message = "متن بازخورد را وارد کنید.";
    if (nextErrors.subject || nextErrors.message) {
      setFieldErrors(nextErrors);
      setError(null);
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setFieldErrors({});
    try {
      const result = await apiMutate<{ message: string }>("feedback", {
        type,
        subject: subject.trim(),
        message: message.trim(),
      });
      setSubject("");
      setMessage("");
      toast.success(result?.message ?? "بازخورد شما ثبت شد.");
      await mutate(MY_FEEDBACK_KEY);
    } catch (caught) {
      const text = errorMessage(caught);
      setError(text);
      toast.error(text);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section id="feedback-form" className="panel form-stack" aria-labelledby="feedback-form-title">
      <h2 id="feedback-form-title" className="h3">ارسال بازخورد</h2>
      <p className="muted small">
        پیشنهادها، خطاها و شکایت‌های خود را برای ما بنویسید؛ پاسخ به‌صورت اعلان برای شما ارسال می‌شود.
      </p>

      {!signedIn ? (
        <Notice>
          برای ارسال بازخورد <Link href="/login?next=/support">ورود</Link> لازم است. اگر حساب ندارید، می‌توانید <Link href="/register">ثبت‌نام</Link> کنید.
        </Notice>
      ) : null}

      <form className="form-stack fb-form" onSubmit={handleSubmit} noValidate>
        {error ? <Notice tone="error">{error}</Notice> : null}

        <div className="form-grid">
          <div className="field">
            <label htmlFor="feedback-type">نوع بازخورد</label>
            <select id="feedback-type" value={type} onChange={(event) => setType(Number(event.target.value))}>
              {FEEDBACK_TYPES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="feedback-subject">موضوع</label>
            <input
              id="feedback-subject"
              maxLength={200}
              required
              value={subject}
              onChange={(event) => { setSubject(event.target.value); if (fieldErrors.subject) setFieldErrors((current) => ({ ...current, subject: undefined })); }}
              placeholder="خلاصه‌ای از موضوع"
              aria-invalid={fieldErrors.subject ? true : undefined}
              aria-describedby={fieldErrors.subject ? "feedback-subject-error" : undefined}
            />
            {fieldErrors.subject ? (
              <span id="feedback-subject-error" className="small admin-error" role="alert">{fieldErrors.subject}</span>
            ) : null}
          </div>
        </div>

        <div className="field">
          <label htmlFor="feedback-message">متن بازخورد</label>
          <textarea
            id="feedback-message"
            maxLength={4000}
            required
            value={message}
            onChange={(event) => { setMessage(event.target.value); if (fieldErrors.message) setFieldErrors((current) => ({ ...current, message: undefined })); }}
            placeholder="شرح کامل پیشنهاد، خطا یا شکایت"
            aria-invalid={fieldErrors.message ? true : undefined}
            aria-describedby={fieldErrors.message ? "feedback-message-error" : undefined}
          />
          {fieldErrors.message ? (
            <span id="feedback-message-error" className="small admin-error" role="alert">{fieldErrors.message}</span>
          ) : null}
        </div>

        <div className="row">
          {signedIn ? (
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? "در حال ارسال…" : "ارسال بازخورد"}
            </button>
          ) : (
            <Link className="btn btn-primary" href="/login?next=/support">
              ورود برای ارسال
            </Link>
          )}
        </div>
      </form>
    </section>
  );
}

function MyFeedback() {
  const { data, error, isLoading, mutate: reload } = useSWR<FeedbackItem[]>(MY_FEEDBACK_KEY, apiFetcher);

  return (
    <section className="stack-sm" aria-labelledby="my-feedback-title">
      <h2 id="my-feedback-title" className="h3">بازخوردهای من</h2>

      {isLoading ? <ListSkeleton rows={2} label="در حال بارگذاری بازخوردها…" /> : null}
      {isUnauthorizedError(error) ? (
        <EmptyState
          title="برای دیدن بازخوردهای خود وارد شوید"
          description="پس از ورود، همه‌ی بازخوردهای ارسالی و پاسخ‌های پشتیبانی اینجا نمایش داده می‌شوند."
          action={
            <Link className="btn btn-primary" href="/login?next=/support">
              ورود به حساب
            </Link>
          }
        />
      ) : null}
      {error && !isUnauthorizedError(error) ? <ErrorState error={error} onRetry={() => void reload()} /> : null}

      {data && data.length === 0 ? (
        <EmptyState
          title="هنوز بازخوردی ثبت نکرده‌اید"
          description="پیشنهاد یا مشکلی دارید؟ فرم بالا را پر کنید؛ پاسخ پشتیبانی برایتان اعلان می‌شود."
          action={
            <a className="btn btn-ghost" href="#feedback-form">
              ارسال اولین بازخورد
            </a>
          }
        />
      ) : null}

      {data && data.length > 0 ? (
        <ul className="fb-list">
          {data.map((item) => (
            <li key={item.id} className="fb-item">
              <div className="fb-item-head">
                <strong>{item.subject}</strong>
                <span className={`badge badge-${feedbackStatusTone(item.status)}`}>{item.statusText}</span>
              </div>
              <span className="badge badge-neutral">{item.typeText}</span>
              <p className="fb-text">{item.message}</p>
              {item.adminResponse ? (
                <div className="fb-admin-response">
                  <strong>پاسخ پشتیبانی:</strong>
                  <p>{item.adminResponse}</p>
                </div>
              ) : null}
              <time className="muted small" dateTime={item.createdAt}>
                {formatDateTime(parseApiDateTime(item.createdAt))}
              </time>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export function FeedbackView({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="stack-xl">
      <FeedbackForm signedIn={signedIn} />
      {signedIn ? <MyFeedback /> : null}
    </div>
  );
}

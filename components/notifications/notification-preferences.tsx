"use client";

import { useEffect, useState } from "react";
import useSWR, { mutate } from "swr";
import { Notice } from "@/components/notice";
import { useToast } from "@/components/toast/toast-provider";
import { ErrorState, ListSkeleton } from "@/components/ui/state-views";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate } from "@/lib/fetcher";
import { notificationsKeys, type NotificationPreferences } from "@/lib/notifications";
import "./notifications.css";

export function NotificationPreferences() {
  const toast = useToast();
  const { data, error, isLoading, mutate: reload } = useSWR<NotificationPreferences>(notificationsKeys.preferences, apiFetcher);

  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [quietError, setQuietError] = useState<string | null>(null);

  // پس از بارگذاری، یک‌بار مقادیر فرم با مقادیر سرور هم‌گام می‌شوند
  useEffect(() => {
    if (data) setPrefs(data);
  }, [data]);

  if (isLoading) return <ListSkeleton rows={3} label="در حال بارگذاری تنظیمات…" />;
  if (error) return <ErrorState error={error} onRetry={() => void reload()} />;
  if (!prefs) return null;

  function update<K extends keyof NotificationPreferences>(key: K, value: NotificationPreferences[K]) {
    if (key === "quietHoursStart" || key === "quietHoursEnd") setQuietError(null);
    setPrefs((current) => (current === null ? current : { ...current, [key]: value }));
  }

  async function save() {
    if (!prefs) return;
    setErrorText(null);
    setQuietError(null);
    const start = prefs.quietHoursStart || "";
    const end = prefs.quietHoursEnd || "";
    if ((start && !end) || (!start && end)) {
      setQuietError("شروع و پایان ساعات سکوت را هر دو وارد کنید.");
      return;
    }
    setIsSaving(true);
    try {
      await apiMutate("notifications/preferences", {
        pushEnabled: prefs.pushEnabled,
        emailEnabled: prefs.emailEnabled,
        quietHoursStart: start || null,
        quietHoursEnd: end || null,
      }, "PUT");
      toast.success("تنظیمات اعلان‌ها ذخیره شد.");
      await mutate(notificationsKeys.preferences);
    } catch (caught) {
      const message = errorMessage(caught);
      setErrorText(message);
      toast.error(message);
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="panel stack-sm" aria-labelledby="notif-prefs-title">
      <h2 id="notif-prefs-title" className="h3">تنظیمات اعلان‌ها</h2>

      {errorText ? <Notice tone="error">{errorText}</Notice> : null}

      <div className="pref-grid">
        <div className="pref-row">
          <label htmlFor="pref-push">
            اعلان Push
            <span className="muted small">اعلان‌های داخل و خارج از سایت روی دستگاه‌های شما</span>
          </label>
          <input
            id="pref-push"
            className="pref-check"
            type="checkbox"
            checked={prefs.pushEnabled}
            onChange={(event) => update("pushEnabled", event.target.checked)}
          />
        </div>

        <div className="pref-row">
          <label htmlFor="pref-email">
            ایمیل
            <span className="muted small">دریافت خلاصه‌ی اعلان‌ها با ایمیل</span>
          </label>
          <input
            id="pref-email"
            className="pref-check"
            type="checkbox"
            checked={prefs.emailEnabled}
            onChange={(event) => update("emailEnabled", event.target.checked)}
          />
        </div>

        <div className="pref-row">
          <span id="pref-quiet-label">ساعات سکوت</span>
          <span className="muted small">در این بازه اعلانی ارسال نمی‌شود</span>
          <span className="pref-time">
            <label className="sr-only" htmlFor="pref-quiet-start">شروع ساعات سکوت</label>
            <input
              id="pref-quiet-start"
              type="time"
              dir="ltr"
              value={prefs.quietHoursStart ?? ""}
              onChange={(event) => update("quietHoursStart", event.target.value || null)}
              aria-labelledby="pref-quiet-label"
              aria-invalid={quietError ? true : undefined}
              aria-describedby={quietError ? "pref-quiet-error" : undefined}
            />
            <span aria-hidden="true">تا</span>
            <label className="sr-only" htmlFor="pref-quiet-end">پایان ساعات سکوت</label>
            <input
              id="pref-quiet-end"
              type="time"
              dir="ltr"
              value={prefs.quietHoursEnd ?? ""}
              onChange={(event) => update("quietHoursEnd", event.target.value || null)}
              aria-labelledby="pref-quiet-label"
              aria-invalid={quietError ? true : undefined}
              aria-describedby={quietError ? "pref-quiet-error" : undefined}
            />
          </span>
        </div>
      </div>

      {quietError ? (
        <p id="pref-quiet-error" className="small admin-error" role="alert">
          {quietError}
        </p>
      ) : null}

      <div className="row">
        <button type="button" className="btn btn-primary" onClick={save} disabled={isSaving}>
          {isSaving ? "در حال ذخیره…" : "ذخیره تنظیمات"}
        </button>
      </div>
    </section>
  );
}

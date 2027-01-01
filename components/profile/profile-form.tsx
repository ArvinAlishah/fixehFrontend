"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import useSWR, { mutate } from "swr";
import { CityPicker } from "@/components/city-select";
import { Notice } from "@/components/notice";
import { ProfileAvatarEditor } from "@/components/profile/profile-avatar-editor";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import {
  GENDER_OPTIONS,
  HAND_OPTIONS,
  SIDE_OPTIONS,
  SKILL_OPTIONS,
  toProfilePayload,
  type Profile,
} from "@/lib/profile";

const PROFILE_KEY = proxyPath("profile");

function parseOptional(value: string): number | null {
  return value === "" ? null : Number(value);
}

export function ProfileForm() {
  const { data: profile, error, isLoading } = useSWR<Profile>(PROFILE_KEY, apiFetcher);

  const [draft, setDraft] = useState<Profile | null>(null);
  const [baseline, setBaseline] = useState<Profile | null>(null);
  const [provinceId, setProvinceId] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  // مقدار اولیه‌ی فرم یک‌بار از پاسخ سرور گرفته می‌شود
  useEffect(() => {
    if (profile && !draft) {
      setDraft(profile);
      setBaseline(profile);
      setProvinceId(profile.provinceId);
    }
  }, [profile, draft]);

  // وضعیت «تغییرات ذخیره‌نشده»: مقایسه‌ی بار ارسالی پیش‌نویس با آخرین نسخه‌ی ذخیره‌شده
  const isDirty = Boolean(draft && baseline && JSON.stringify(toProfilePayload(draft)) !== JSON.stringify(toProfilePayload(baseline)));

  // هشدار پیش از ترک صفحه وقتی تغییراتی ذخیره نشده است
  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  function resetDraft() {
    if (!baseline) return;
    setDraft(baseline);
    setProvinceId(baseline.provinceId);
    setFeedback(null);
  }

  if (isLoading || (!draft && !error)) return <p className="muted">در حال دریافت اطلاعات…</p>;
  if (error || !draft) return <Notice tone="error">{errorMessage(error)}</Notice>;

  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => setDraft((current) => (current ? { ...current, [key]: value } : current));

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    setFeedback(null);

    if (draft.name.trim() === "" || draft.lastName.trim() === "") {
      setFeedback({ tone: "error", text: "نام و نام‌خانوادگی الزامی است." });
      return;
    }
    if (!draft.cityId) {
      setFeedback({ tone: "error", text: "شهر را انتخاب کنید." });
      return;
    }
    if (draft.email && !/^\S+@\S+\.\S+$/.test(draft.email.trim())) {
      setFeedback({ tone: "error", text: "ایمیل واردشده معتبر نیست." });
      return;
    }

    setIsSaving(true);
    const savedDraft = draft;
    const savedProvinceId = provinceId;
    try {
      await apiMutate("profile", toProfilePayload(draft), "PUT");
      // نسخه‌ی ذخیره‌شده مبنا قرار می‌گیرد تا وضعیت «ذخیره‌نشده» پس از ذخیره‌ی موفق پاک شود؛
      // اگر SWR نسخه‌ی تازه را برنگرداند یا خطا داد، خودِ فرم ذخیره‌شده مبنا می‌شود
      const fresh = await mutate(PROFILE_KEY).catch(() => undefined);
      setBaseline(fresh ?? savedDraft);
      // ورودی‌ها هنگام ذخیره غیرفعال نیستند؛ ویرایش همزمان کاربر با پاسخ سرور بازنویسی نمی‌شود
      if (fresh) {
        setDraft((current) => (current === savedDraft ? fresh : current));
        setProvinceId((current) => (current === savedProvinceId ? fresh.provinceId : current));
      }
      setFeedback({ tone: "success", text: "اطلاعات پروفایل ذخیره شد." });
    } catch (saveError) {
      setFeedback({ tone: "error", text: errorMessage(saveError) });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form className="panel form-stack" onSubmit={handleSubmit} noValidate>
      <div className="profile-form-head">
        <h2 className="h3">اطلاعات و عکس پروفایل</h2>
        {profile?.playerProfileId ? (
          <Link href={`/players/${profile.playerProfileId}`} className="profile-public-link">
            مشاهده پروفایل عمومی
          </Link>
        ) : null}
      </div>
      {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}

      <ProfileAvatarEditor
        profile={profile ?? draft}
        avatarUrl={draft.avatarUrl}
        onAvatarChange={(url) => set("avatarUrl", url)}
      />

      <div className="form-grid">
        <div className="field">
          <label htmlFor="pf-name">نام</label>
          <input id="pf-name" value={draft.name} maxLength={100} onChange={(e) => set("name", e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="pf-last">نام‌خانوادگی</label>
          <input id="pf-last" value={draft.lastName} maxLength={100} onChange={(e) => set("lastName", e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="pf-mobile">شماره موبایل</label>
          <input id="pf-mobile" value={draft.mobile} dir="ltr" readOnly aria-describedby="pf-mobile-hint" />
          <span id="pf-mobile-hint" className="muted small">شماره موبایل از طریق پشتیبانی تغییر می‌کند.</span>
        </div>
        <div className="field">
          <label htmlFor="pf-email">ایمیل</label>
          <input id="pf-email" type="email" dir="ltr" value={draft.email ?? ""} maxLength={256} onChange={(e) => set("email", e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="pf-gender">جنسیت</label>
          <select id="pf-gender" value={draft.gender} onChange={(e) => set("gender", Number(e.target.value))}>
            {GENDER_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="pf-skill">سطح بازی</label>
          <select id="pf-skill" value={draft.skillLevel ?? ""} onChange={(e) => set("skillLevel", parseOptional(e.target.value))}>
            <option value="">انتخاب نشده</option>
            {SKILL_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="pf-hand">دست غالب</label>
          <select id="pf-hand" value={draft.dominantHand ?? ""} onChange={(e) => set("dominantHand", parseOptional(e.target.value))}>
            <option value="">انتخاب نشده</option>
            {HAND_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="pf-side">سمت بازی</label>
          <select id="pf-side" value={draft.preferredSide ?? ""} onChange={(e) => set("preferredSide", parseOptional(e.target.value))}>
            <option value="">انتخاب نشده</option>
            {SIDE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
        </div>
        <div className="form-span-full">
          <CityPicker
            idPrefix="pf"
            provinceId={provinceId}
            cityId={draft.cityId || null}
            onProvinceChange={(id) => { setProvinceId(id); set("cityId", 0); }}
            onCityChange={(id) => set("cityId", id ?? 0)}
            required
          />
        </div>
        <div className="field form-span-full">
          <label htmlFor="pf-desc">درباره‌ی من</label>
          <textarea id="pf-desc" rows={3} maxLength={2000} value={draft.description ?? ""} onChange={(e) => set("description", e.target.value)} />
        </div>
      </div>

      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={isSaving}>{isSaving ? "در حال ذخیره…" : "ذخیره تغییرات"}</button>
        <button type="button" className="btn btn-ghost" onClick={resetDraft} disabled={isSaving || !isDirty}>بازنشانی</button>
        <span role="status" aria-live="polite" className={isDirty ? "muted small" : undefined}>
          {isDirty ? "تغییرات ذخیره‌نشده دارید." : ""}
        </span>
      </div>
    </form>
  );
}

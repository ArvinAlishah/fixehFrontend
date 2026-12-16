"use client";

import { useState } from "react";
import useSWR from "swr";
import { ImageUploader } from "@/components/ui/image-uploader";
import { Notice } from "@/components/notice";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { errorMessage } from "@/lib/errors";
import { formatDateTime, parseApiDateTime, resolveMediaUrl } from "@/lib/format";
import type { AdminHomeSlide, HomeSlideUpsert } from "@/lib/types";
import { PageHead, QueryState } from "./admin-ui";

const MAX_SLIDES = 20;

type Draft = {
  id: number | null;
  title: string;
  subtitle: string;
  imageUrl: string[];
  linkUrl: string;
  buttonText: string;
  displayOrder: number;
  isActive: boolean;
  startsAt: string;
  endsAt: string;
};

const EMPTY_DRAFT: Draft = {
  id: null,
  title: "",
  subtitle: "",
  imageUrl: [],
  linkUrl: "",
  buttonText: "",
  displayOrder: 0,
  isActive: true,
  startsAt: "",
  endsAt: "",
};

function toDraft(slide: AdminHomeSlide): Draft {
  return {
    id: slide.id,
    title: slide.title,
    subtitle: slide.subtitle ?? "",
    imageUrl: [slide.imageUrl],
    linkUrl: slide.linkUrl ?? "",
    buttonText: slide.buttonText ?? "",
    displayOrder: slide.displayOrder,
    isActive: slide.isActive,
    startsAt: slide.startsAt ? slide.startsAt.slice(0, 16) : "",
    endsAt: slide.endsAt ? slide.endsAt.slice(0, 16) : "",
  };
}

export function SlidesView() {
  const { data: slides, error, isLoading, mutate } = useSWR<AdminHomeSlide[]>(proxyPath("admin/home-slides"), apiFetcher);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function update(patch: Partial<Draft>) {
    setDraft((current) => (current ? { ...current, ...patch } : current));
  }

  async function save() {
    if (!draft) return;
    if (draft.title.trim().length < 2) {
      setFormError("عنوان اسلاید را بنویسید.");
      return;
    }
    if (draft.imageUrl.length === 0) {
      setFormError("عکس اسلاید را آپلود کنید.");
      return;
    }
    if (draft.linkUrl.trim() && !(/^https:\/\//i.test(draft.linkUrl.trim()) || draft.linkUrl.trim().startsWith("/"))) {
      setFormError("لینک باید مسیر داخلی (مثل /clubs) یا آدرس https باشد.");
      return;
    }

    const payload: HomeSlideUpsert = {
      title: draft.title.trim(),
      subtitle: draft.subtitle.trim() || null,
      imageUrl: draft.imageUrl[0],
      linkUrl: draft.linkUrl.trim() || null,
      buttonText: draft.buttonText.trim() || null,
      displayOrder: draft.displayOrder,
      isActive: draft.isActive,
      startsAt: draft.startsAt ? new Date(draft.startsAt).toISOString() : null,
      endsAt: draft.endsAt ? new Date(draft.endsAt).toISOString() : null,
    };

    setBusy(true);
    setFormError(null);
    try {
      if (draft.id) {
        await apiMutate(`admin/home-slides/${draft.id}`, payload, "PUT");
        setNotice("اسلاید ویرایش شد.");
      } else {
        await apiMutate("admin/home-slides", payload);
        setNotice("اسلاید ساخته شد.");
      }
      setDraft(null);
      await mutate();
    } catch (e) {
      setFormError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(slide: AdminHomeSlide) {
    setListError(null);
    try {
      await apiMutate(`admin/home-slides/${slide.id}`, {
        title: slide.title,
        subtitle: slide.subtitle,
        imageUrl: slide.imageUrl,
        linkUrl: slide.linkUrl,
        buttonText: slide.buttonText,
        displayOrder: slide.displayOrder,
        isActive: !slide.isActive,
        startsAt: slide.startsAt,
        endsAt: slide.endsAt,
      }, "PUT");
      await mutate();
    } catch (e) {
      setListError(errorMessage(e));
    }
  }

  async function remove(slide: AdminHomeSlide) {
    if (!window.confirm(`حذف اسلاید «${slide.title}» قطعی است. ادامه می‌دهید؟`)) return;
    setListError(null);
    try {
      await apiMutate(`admin/home-slides/${slide.id}`, undefined, "DELETE");
      await mutate();
    } catch (e) {
      setListError(errorMessage(e));
    }
  }

  return (
    <>
      <PageHead
        title="اسلایدر صفحه اصلی"
        subtitle={`اسلایدهای بنر بالای صفحه اصلی؛ فقط عکس آپلودشده و لینک داخلی یا https مجاز است (حداکثر ${MAX_SLIDES} اسلاید)`}
        actions={
          !draft ? (
            <button type="button" className="btn btn-primary" onClick={() => { setDraft({ ...EMPTY_DRAFT, displayOrder: (slides?.length ?? 0) + 1 }); setFormError(null); }} disabled={(slides?.length ?? 0) >= MAX_SLIDES}>
              افزودن اسلاید
            </button>
          ) : null
        }
      />

      {notice ? <Notice tone="success">{notice}</Notice> : null}
      {listError ? <Notice tone="error">{listError}</Notice> : null}

      {draft ? (
        <section className="admin-filters" aria-label="فرم اسلاید">
          <div className="field">
            <label htmlFor="sl-title">عنوان (الزامی)</label>
            <input id="sl-title" value={draft.title} maxLength={120} onChange={(e) => update({ title: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="sl-subtitle">زیرعنوان</label>
            <input id="sl-subtitle" value={draft.subtitle} maxLength={300} onChange={(e) => update({ subtitle: e.target.value })} />
          </div>
          <ImageUploader
            kind="slide"
            idPrefix="slide"
            label="عکس اسلاید"
            value={draft.imageUrl}
            max={1}
            onChange={(urls) => update({ imageUrl: urls })}
          />
          <div className="field">
            <label htmlFor="sl-link">لینک (اختیاری)</label>
            <input id="sl-link" dir="ltr" placeholder="/clubs یا https://..." value={draft.linkUrl} maxLength={500} onChange={(e) => update({ linkUrl: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="sl-button">متن دکمه (اختیاری)</label>
            <input id="sl-button" value={draft.buttonText} maxLength={40} onChange={(e) => update({ buttonText: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="sl-order">ترتیب نمایش</label>
            <input id="sl-order" type="number" min={0} max={1000} value={draft.displayOrder} onChange={(e) => update({ displayOrder: Number(e.target.value) })} />
          </div>
          <div className="field">
            <label htmlFor="sl-active">
              <input id="sl-active" type="checkbox" checked={draft.isActive} onChange={(e) => update({ isActive: e.target.checked })} /> نمایش فعال
            </label>
          </div>
          <div className="field">
            <label htmlFor="sl-start">شروع نمایش (اختیاری)</label>
            <input id="sl-start" type="datetime-local" value={draft.startsAt} onChange={(e) => update({ startsAt: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="sl-end">پایان نمایش (اختیاری)</label>
            <input id="sl-end" type="datetime-local" value={draft.endsAt} onChange={(e) => update({ endsAt: e.target.value })} />
          </div>

          {formError ? <Notice tone="error">{formError}</Notice> : null}

          <div className="admin-reason-actions">
            <button type="button" className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "در حال ذخیره…" : "ذخیره اسلاید"}</button>
            <button type="button" className="btn btn-ghost" onClick={() => { setDraft(null); setFormError(null); }}>انصراف</button>
          </div>
        </section>
      ) : null}

      <QueryState isLoading={isLoading} error={error}>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>عکس</th><th>عنوان</th><th>ترتیب</th><th>وضعیت</th><th>زمان‌بندی</th><th>عملیات</th></tr></thead>
            <tbody>
              {slides?.length === 0 ? <tr><td colSpan={6} className="muted">اسلایدی ثبت نشده است.</td></tr> : null}
              {slides?.map((slide) => (
                <tr key={slide.id}>
                  <td><img src={resolveMediaUrl(slide.imageUrl) ?? ""} alt="" width={96} height={54} style={{ objectFit: "cover", borderRadius: 8 }} loading="lazy" /></td>
                  <td>
                    <span className="b">{slide.title}</span>
                    {slide.subtitle ? <div className="muted small">{slide.subtitle}</div> : null}
                  </td>
                  <td>{slide.displayOrder}</td>
                  <td>
                    <span className={`badge ${slide.isActive ? "badge-info" : ""}`}>{slide.isActive ? "فعال" : "غیرفعال"}</span>
                  </td>
                  <td className="small muted">
                    {slide.startsAt || slide.endsAt
                      ? `${slide.startsAt ? formatDateTime(parseApiDateTime(slide.startsAt)) : "—"} تا ${slide.endsAt ? formatDateTime(parseApiDateTime(slide.endsAt)) : "—"}`
                      : "همیشه"}
                  </td>
                  <td>
                    <div className="admin-reason-actions">
                      <button type="button" className="btn btn-ghost" onClick={() => { setDraft(toDraft(slide)); setFormError(null); window.scrollTo({ top: 0, behavior: "smooth" }); }}>ویرایش</button>
                      <button type="button" className="btn btn-ghost" onClick={() => toggleActive(slide)}>{slide.isActive ? "پنهان" : "نمایش"}</button>
                      <button type="button" className="btn btn-danger" onClick={() => remove(slide)}>حذف</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </QueryState>
    </>
  );
}

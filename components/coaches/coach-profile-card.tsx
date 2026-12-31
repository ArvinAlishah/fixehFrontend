"use client";

import { useEffect, useState, type FormEvent } from "react";
import useSWR, { mutate } from "swr";
import { Notice } from "@/components/notice";
import { JalaliDateTimePicker } from "@/components/ui/jalali-date-picker";
import { TomanInput } from "@/components/ui/toman-input";
import { ApiError, errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { formatCount, formatDateTime, parseApiDateTime } from "@/lib/format";
import type { CoachMe, CoachStudent } from "@/lib/coaches";
import "./coaches.css";

const KEY = proxyPath("coaches/me");
const STUDENTS_KEY = proxyPath("coaches/me/students");

// پروفایل مربی زیرمجموعه‌ی پروفایل بازیکن است؛ تا تأیید ادمین در لیست عمومی نمی‌آید
export function CoachProfileCard() {
  const { data: me, error, isLoading } = useSWR<CoachMe | null>(KEY, async (url: string) => {
    try {
      return await apiFetcher<CoachMe>(url);
    } catch (caught) {
      // نبودن پروفایل مربی (۴۰۴) خطا نیست؛ ۴۰۱ و بقیه خطاها با مسیر مشترک apiFetcher رسیدگی می‌شوند
      if (caught instanceof ApiError && caught.status === 404) return null;
      throw caught;
    }
  });
  const { data: students } = useSWR<CoachStudent[]>(me ? STUDENTS_KEY : null, apiFetcher);

  const [form, setForm] = useState({ specialization: "", experienceYears: "0", hourlyRate: "0", biography: "" });
  const [slot, setSlot] = useState({ start: "", end: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (me) setForm({ specialization: me.specialization, experienceYears: String(me.experienceYears), hourlyRate: String(me.hourlyRate), biography: me.biography ?? "" });
  }, [me]);

  if (isLoading) return null;
  if (error) return <Notice tone="error">{errorMessage(error)}</Notice>;

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      await mutate(KEY);
      setMessage({ tone: "success", text: success });
    } catch (e) {
      setMessage({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy(false);
    }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (form.specialization.trim() === "") { setMessage({ tone: "error", text: "تخصص را بنویسید." }); return; }
    void run(async () => {
      await apiMutate("coaches/me", {
        specialization: form.specialization.trim(), experienceYears: Number(form.experienceYears) || 0,
        hourlyRate: Number(form.hourlyRate) || 0, biography: form.biography.trim() || null,
      }, "PUT");
      setEditing(false);
    }, me ? "پروفایل مربی ذخیره شد." : "درخواست مربی‌گری ثبت شد؛ بعد از تأیید پشتیبانی در لیست عمومی می‌آید.");
  }

  function addSlot(event: FormEvent) {
    event.preventDefault();
    if (!slot.start || !slot.end) { setMessage({ tone: "error", text: "ساعت شروع و پایان را وارد کنید." }); return; }
    void run(async () => {
      await apiMutate("coaches/me/slots", { startAt: new Date(slot.start).toISOString(), endAt: new Date(slot.end).toISOString() });
      setSlot({ start: "", end: "" });
    }, "ساعت جدید اضافه شد.");
  }

  const showForm = !me || editing;

  return (
    <section className="panel stack-sm" aria-labelledby="coach-card-title">
      <h2 id="coach-card-title" className="h3">پروفایل مربی من</h2>
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}

      {me ? (
        <p className="small">
          وضعیت: <span className={`badge ${me.isVerified ? "badge-success" : "badge-warning"}`}>{me.isVerified ? "تأییدشده" : "در انتظار تأیید پشتیبانی"}</span>
          {!me.isActive ? <span className="badge badge-danger" style={{ marginInlineStart: 6 }}>غیرفعال</span> : null}
        </p>
      ) : <p className="muted small">اگر مربی هستید، پروفایل مربی بسازید تا بازیکنان بتوانند دانش‌آموزتان شوند.</p>}

      {showForm ? (
        <form className="stack-sm" onSubmit={save} noValidate>
          <div className="field"><label htmlFor="co-spec">تخصص</label><input id="co-spec" maxLength={200} value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} placeholder="مثلاً تکنیک ضربه و تاکتیک دونفره" /></div>
          <div className="form-grid">
            <div className="field"><label htmlFor="co-exp">سابقه (سال)</label><input id="co-exp" type="number" min={0} max={60} value={form.experienceYears} onChange={(e) => setForm({ ...form, experienceYears: e.target.value })} dir="ltr" /></div>
            <div className="field"><label htmlFor="co-rate">نرخ ساعتی</label><TomanInput id="co-rate" value={form.hourlyRate} onChange={(value) => setForm({ ...form, hourlyRate: value })} min={0} /></div>
          </div>
          <div className="field"><label htmlFor="co-bio">درباره‌ی من</label><textarea id="co-bio" rows={3} maxLength={2000} value={form.biography} onChange={(e) => setForm({ ...form, biography: e.target.value })} /></div>
          <div className="row">
            <button type="submit" className="btn btn-primary" disabled={busy}>{me ? "ذخیره" : "ثبت درخواست مربی‌گری"}</button>
            {me ? <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>انصراف</button> : null}
          </div>
        </form>
      ) : me ? (
        <>
          <p className="small">{me.specialization} • {formatCount(me.experienceYears)} سال • {formatCount(me.totalStudents)} دانش‌آموز</p>
          <button type="button" className="btn btn-ghost" onClick={() => setEditing(true)}>ویرایش پروفایل مربی</button>

          <div className="stack-sm">
            <p className="b small">ساعت‌های آزاد من</p>
            {me.slots.length === 0 ? <p className="muted small">ساعتی ثبت نشده است.</p> : (
              <ul className="slot-list">
                {me.slots.map((s) => (
                  <li key={s.id} className="slot-chip">
                    <span>{formatDateTime(parseApiDateTime(s.startAt))}</span>
                    <button type="button" className="btn btn-ghost" disabled={busy} aria-label="حذف این ساعت" onClick={() => run(() => apiMutate(`coaches/me/slots/${s.id}`, undefined, "DELETE"), "ساعت حذف شد.")}>×</button>
                  </li>
                ))}
              </ul>
            )}
            <form className="row" onSubmit={addSlot}>
              <div className="field"><label htmlFor="sl-s">شروع</label><JalaliDateTimePicker id="sl-s" value={slot.start} onChange={(start) => setSlot((current) => ({ ...current, start }))} /></div>
              <div className="field"><label htmlFor="sl-e">پایان</label><JalaliDateTimePicker id="sl-e" value={slot.end} onChange={(end) => setSlot((current) => ({ ...current, end }))} /></div>
              <button type="submit" className="btn btn-ghost" disabled={busy}>افزودن ساعت</button>
            </form>
          </div>

          <div className="stack-sm">
            <p className="b small">دانش‌آموزان من</p>
            {!students || students.length === 0 ? <p className="muted small">هنوز دانش‌آموزی ندارید.</p> : (
              <ul className="stack-sm">{students.map((s) => <li key={s.playerProfileId} className="friend-row"><span>{s.name}</span><span className="muted small">{formatDateTime(parseApiDateTime(s.enrollmentDate))}</span></li>)}</ul>
            )}
          </div>
        </>
      ) : null}
    </section>
  );
}

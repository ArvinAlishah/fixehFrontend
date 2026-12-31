"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import { JalaliDatePicker } from "@/components/ui/jalali-date-picker";
import { Notice } from "@/components/notice";
import { CourtDailySchedule } from "@/components/panel/court-daily-schedule";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { ApiError, errorMessage } from "@/lib/errors";
import { dateKeyToDate, formatDay } from "@/lib/format";

type WeeklyHour = {
  dayOfWeek: number;
  openTime: string;
  closeTime: string;
  isClosed: boolean;
};

type Closure = {
  id: number;
  courtId: number | null;
  courtName: string | null;
  type: number;
  startDate: string;
  endDate: string;
  openTime: string | null;
  closeTime: string | null;
  reason: string | null;
};

type CourtSchedule = {
  courtId: number;
  courtName: string;
  hasCustomHours: boolean;
  weeklyHours: WeeklyHour[];
};

type ClubSchedule = {
  clubId: number;
  clubName: string;
  defaultSlotDurationMinutes: number;
  advanceBookingDays: number;
  minNoticeMinutes: number;
  weeklyHours: WeeklyHour[];
  closures: Closure[];
  courtSchedules: CourtSchedule[];
};

const WEEK_DAYS = [
  { value: 6, label: "شنبه" },
  { value: 0, label: "یکشنبه" },
  { value: 1, label: "دوشنبه" },
  { value: 2, label: "سه‌شنبه" },
  { value: 3, label: "چهارشنبه" },
  { value: 4, label: "پنجشنبه" },
  { value: 5, label: "جمعه" },
];

const DEFAULT_HOURS: WeeklyHour[] = WEEK_DAYS.map((day) => ({
  dayOfWeek: day.value,
  openTime: "09:00",
  closeTime: "23:00",
  isClosed: day.value === 5,
}));

function normalizeTime(value: string | null | undefined): string {
  return value?.slice(0, 5) || "09:00";
}

function toPersianDate(dateKey: string): string {
  return formatDay(dateKeyToDate(dateKey));
}

export function ScheduleManager() {
  const { data, error, isLoading, mutate } = useSWR<ClubSchedule>(
    proxyPath("rental-owner/schedule"),
    apiFetcher,
  );
  const [hours, setHours] = useState<WeeklyHour[]>(DEFAULT_HOURS);
  const [selectedCourtId, setSelectedCourtId] = useState<number | null>(null);
  const [resettingCourt, setResettingCourt] = useState(false);
  const initializedScope = useRef<string | null>(null);
  const settingsInitialized = useRef(false);
  const [savingWeekly, setSavingWeekly] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [savingClosure, setSavingClosure] = useState(false);
  const [slotDuration, setSlotDuration] = useState(60);
  const [advanceBookingDays, setAdvanceBookingDays] = useState(30);
  const [minNoticeMinutes, setMinNoticeMinutes] = useState(60);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; message: string } | null>(null);
  const [closureType, setClosureType] = useState("1");
  const [closureCourtId, setClosureCourtId] = useState("club");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [openTime, setOpenTime] = useState("09:00");
  const [closeTime, setCloseTime] = useState("18:00");
  const [reason, setReason] = useState("");

  const scopeKey = selectedCourtId === null ? "club" : `court:${selectedCourtId}`;
  useEffect(() => {
    if (!data) return;
    if (!settingsInitialized.current) {
      setSlotDuration(data.defaultSlotDurationMinutes);
      setAdvanceBookingDays(data.advanceBookingDays);
      setMinNoticeMinutes(data.minNoticeMinutes);
      settingsInitialized.current = true;
    }
    if (initializedScope.current !== scopeKey) {
      const courtSchedule = selectedCourtId === null
        ? null
        : data.courtSchedules.find((item) => item.courtId === selectedCourtId);
      const selectedHours = courtSchedule?.hasCustomHours ? courtSchedule.weeklyHours : data.weeklyHours;
      setHours(WEEK_DAYS.map((day) => {
        const existing = selectedHours.find((item) => item.dayOfWeek === day.value);
        return existing
          ? { ...existing, openTime: normalizeTime(existing.openTime), closeTime: normalizeTime(existing.closeTime) }
          : { dayOfWeek: day.value, openTime: "09:00", closeTime: "23:00", isClosed: true };
      }));
      initializedScope.current = scopeKey;
    }
  }, [data, scopeKey, selectedCourtId]);

  const openDays = useMemo(() => hours.filter((item) => !item.isClosed).length, [hours]);

  function updateHour(dayOfWeek: number, patch: Partial<WeeklyHour>) {
    setHours((current) => current.map((item) => item.dayOfWeek === dayOfWeek ? { ...item, ...patch } : item));
  }

  async function saveWeekly(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingWeekly(true);
    setNotice(null);
    try {
      await apiMutate("rental-owner/schedule/weekly", { courtId: selectedCourtId, hours }, "PUT");
      await mutate();
      setNotice({ tone: "success", message: selectedCourtId === null ? "برنامه هفتگی باشگاه ذخیره شد." : "برنامه اختصاصی زمین ذخیره شد." });
    } catch (saveError) {
      setNotice({ tone: "error", message: errorMessage(saveError) });
    } finally {
      setSavingWeekly(false);
    }
  }

  async function resetCourtSchedule() {
    if (selectedCourtId === null) return;
    setResettingCourt(true);
    setNotice(null);
    try {
      await apiMutate(`rental-owner/schedule/weekly/courts/${selectedCourtId}`, undefined, "DELETE");
      await mutate();
      setSelectedCourtId(null);
      setNotice({ tone: "success", message: "این زمین دوباره از برنامه کل باشگاه استفاده می‌کند." });
    } catch (resetError) {
      setNotice({ tone: "error", message: errorMessage(resetError) });
    } finally {
      setResettingCourt(false);
    }
  }

  async function saveSettings(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingSettings(true);
    setNotice(null);
    try {
      await apiMutate("rental-owner/schedule/settings", {
        defaultSlotDurationMinutes: slotDuration,
        advanceBookingDays,
        minNoticeMinutes,
      }, "PUT");
      await mutate();
      setNotice({ tone: "success", message: "قوانین رزرو ذخیره شد." });
    } catch (saveError) {
      setNotice({ tone: "error", message: errorMessage(saveError) });
    } finally {
      setSavingSettings(false);
    }
  }

  async function createClosure(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!startDate || !endDate) {
      setNotice({ tone: "error", message: "تاریخ شروع و پایان را انتخاب کنید." });
      return;
    }
    if (endDate < startDate) {
      setNotice({ tone: "error", message: "تاریخ پایان نمی‌تواند قبل از تاریخ شروع باشد." });
      return;
    }
    setSavingClosure(true);
    setNotice(null);
    try {
      await apiMutate("rental-owner/schedule/closures", {
        type: Number(closureType),
        startDate,
        endDate,
        openTime: closureType === "2" ? openTime : null,
        closeTime: closureType === "2" ? closeTime : null,
        reason: reason.trim() || null,
        courtId: closureCourtId === "club" ? null : Number(closureCourtId),
      });
      setStartDate("");
      setEndDate("");
      setReason("");
      setClosureCourtId("club");
      await mutate();
      setNotice({ tone: "success", message: closureType === "1" ? "تعطیلی ثبت شد." : "ساعات ویژه ثبت شد." });
    } catch (saveError) {
      setNotice({ tone: "error", message: errorMessage(saveError) });
    } finally {
      setSavingClosure(false);
    }
  }

  async function deleteClosure(id: number) {
    setDeletingId(id);
    setNotice(null);
    try {
      await apiMutate(`rental-owner/schedule/closures/${id}`, undefined, "DELETE");
      await mutate();
      setNotice({ tone: "success", message: "مورد از برنامه زمانی حذف شد." });
    } catch (deleteError) {
      setNotice({ tone: "error", message: errorMessage(deleteError) });
    } finally {
      setDeletingId(null);
    }
  }

  if (isLoading) return <p className="muted" role="status">در حال دریافت برنامه زمانی…</p>;
  if (error instanceof ApiError && error.status === 404) {
    return <Notice tone="info">ابتدا اطلاعات باشگاه را در بخش <Link href="/panel/club">اطلاعات باشگاه</Link> ثبت کنید تا بتوانید برنامه زمانی آن را تنظیم کنید.</Notice>;
  }
  if (error) return <Notice tone="error">{errorMessage(error)}</Notice>;
  if (!data) return null;

  const closures = [...data.closures].sort((a, b) => a.startDate.localeCompare(b.startDate));
  const selectedCourtSchedule = selectedCourtId === null
    ? null
    : data.courtSchedules.find((item) => item.courtId === selectedCourtId) ?? null;

  return (
    <div className="schedule-manager stack">
      <section className="schedule-summary" aria-label="خلاصه برنامه زمانی">
        <div>
          <span className="schedule-eyebrow">برنامه فعالیت</span>
          <h2>{data.clubName}</h2>
          <p>ساعات فعالیت را یک‌بار تنظیم کنید؛ فیکسه سانس‌های قابل رزرو را به‌صورت خودکار محاسبه می‌کند.</p>
        </div>
        <div className="schedule-summary-stat">
          <strong>{new Intl.NumberFormat("fa-IR").format(openDays)}</strong>
          <span>روز فعال در هفته</span>
        </div>
      </section>

      {notice ? <Notice tone={notice.tone}>{notice.message}</Notice> : null}

      <CourtDailySchedule courts={data.courtSchedules.map((court) => ({ courtId: court.courtId, courtName: court.courtName }))} />

      <section className="panel schedule-section">
        <div className="schedule-section-heading">
          <div>
            <span className="schedule-eyebrow">۱ · برنامه تکرارشونده</span>
            <h2 className="h3">ساعات کاری هفتگی</h2>
            <p className="muted">روزهای فعالیت و بازه پذیرش رزرو را برای هر روز مشخص کنید.</p>
          </div>
          <span className="schedule-section-note">هفته از شنبه شروع می‌شود</span>
        </div>

        <div className="schedule-scope-row">
          <label className="field">
            <span>این برنامه برای کدام محدوده است؟</span>
            <select value={selectedCourtId === null ? "club" : String(selectedCourtId)} onChange={(event) => setSelectedCourtId(event.target.value === "club" ? null : Number(event.target.value))}>
              <option value="club">کل باشگاه · برنامه پیش‌فرض</option>
              {data.courtSchedules.map((item) => (
                <option key={item.courtId} value={item.courtId}>
                  {item.courtName} · {item.hasCustomHours ? "برنامه اختصاصی" : "برنامه کل باشگاه"}
                </option>
              ))}
            </select>
          </label>
          {selectedCourtId !== null ? (
            selectedCourtSchedule?.hasCustomHours ? (
              <button type="button" className="btn btn-ghost schedule-reset-court" onClick={resetCourtSchedule} disabled={resettingCourt}>
                {resettingCourt ? "در حال بازنشانی…" : "بازگشت به برنامه کل باشگاه"}
              </button>
            ) : (
              <p className="muted small schedule-inherit-note">این زمین فعلاً از برنامه کل باشگاه پیروی می‌کند. با ذخیره، برنامه اختصاصی برای آن ساخته می‌شود.</p>
            )
          ) : null}
        </div>

        <form className="schedule-week-form" onSubmit={saveWeekly}>
          <div className="schedule-week-head" aria-hidden="true">
            <span>روز</span><span>شروع فعالیت</span><span>پایان فعالیت</span><span>وضعیت</span>
          </div>
          {WEEK_DAYS.map((day) => {
            const item = hours.find((hour) => hour.dayOfWeek === day.value) ?? DEFAULT_HOURS.find((hour) => hour.dayOfWeek === day.value)!;
            return (
              <div className={`schedule-week-row ${item.isClosed ? "is-closed" : ""}`} key={day.value}>
                <strong className="schedule-day-name">{day.label}</strong>
                <label className="schedule-time-input">
                  <span className="sr-only">ساعت شروع {day.label}</span>
                  <input type="time" dir="ltr" value={item.openTime} disabled={item.isClosed} onChange={(event) => updateHour(day.value, { openTime: event.target.value })} />
                </label>
                <label className="schedule-time-input">
                  <span className="sr-only">ساعت پایان {day.label}</span>
                  <input type="time" dir="ltr" value={item.closeTime} disabled={item.isClosed} onChange={(event) => updateHour(day.value, { closeTime: event.target.value })} />
                </label>
                <label className="schedule-day-toggle">
                  <input type="checkbox" checked={item.isClosed} onChange={(event) => updateHour(day.value, { isClosed: event.target.checked })} />
                  <span>{item.isClosed ? "تعطیل" : "فعال"}</span>
                </label>
              </div>
            );
          })}
          <div className="schedule-form-footer">
            <p className="muted small">ساعات بسته‌شدن باید بعد از ساعت شروع همان روز باشد.</p>
            <button type="submit" className="btn btn-primary" disabled={savingWeekly}>
              {savingWeekly ? "در حال ذخیره…" : "ذخیره برنامه هفتگی"}
            </button>
          </div>
        </form>
      </section>

      <section className="schedule-two-column">
        <div className="panel schedule-section">
          <div className="schedule-section-heading">
            <div>
              <span className="schedule-eyebrow">۲ · استثناهای تقویم</span>
              <h2 className="h3">تعطیلی یا ساعات ویژه</h2>
              <p className="muted">برای یک تاریخ یا چند روز، برنامه عادی را تغییر دهید.</p>
            </div>
          </div>
          <form className="form-grid schedule-closure-form" onSubmit={createClosure}>
            <label className="field form-span-full">
              <span>محدوده اعمال تغییر</span>
              <select value={closureCourtId} onChange={(event) => setClosureCourtId(event.target.value)}>
                <option value="club">تمام زمین‌های باشگاه</option>
                {data.courtSchedules.map((court) => <option key={court.courtId} value={court.courtId}>{court.courtName}</option>)}
              </select>
            </label>
            <label className="field form-span-full">
              <span>نوع تغییر</span>
              <select value={closureType} onChange={(event) => setClosureType(event.target.value)}>
                <option value="1">تعطیلی کامل</option>
                <option value="2">ساعات کاری ویژه</option>
              </select>
            </label>
            <label className="field">
              <span>از تاریخ</span>
              <JalaliDatePicker id="closure-start" value={startDate} onChange={setStartDate} placeholder="تاریخ شروع" />
            </label>
            <label className="field">
              <span>تا تاریخ</span>
              <JalaliDatePicker id="closure-end" value={endDate} onChange={setEndDate} min={startDate || undefined} placeholder="تاریخ پایان" />
            </label>
            {closureType === "2" ? (
              <>
                <label className="field">
                  <span>شروع فعالیت</span>
                  <input type="time" dir="ltr" value={openTime} onChange={(event) => setOpenTime(event.target.value)} required />
                </label>
                <label className="field">
                  <span>پایان فعالیت</span>
                  <input type="time" dir="ltr" value={closeTime} onChange={(event) => setCloseTime(event.target.value)} required />
                </label>
              </>
            ) : null}
            <label className="field form-span-full">
              <span>توضیح (اختیاری)</span>
              <input value={reason} onChange={(event) => setReason(event.target.value)} maxLength={1000} placeholder="مثلاً تعمیرات زمین یا تعطیلی مناسبتی" />
            </label>
            <div className="form-span-full schedule-form-footer">
              <p className="muted small">{closureCourtId === "club" ? "این تغییر روی تمام زمین‌های باشگاه اعمال می‌شود." : `این تغییر فقط روی ${data.courtSchedules.find((court) => String(court.courtId) === closureCourtId)?.courtName ?? "زمین انتخاب‌شده"} اعمال می‌شود.`}</p>
              <button type="submit" className="btn btn-primary" disabled={savingClosure}>
                {savingClosure ? "در حال ثبت…" : "ثبت تغییر تقویم"}
              </button>
            </div>
          </form>
        </div>

        <section className="panel schedule-section schedule-rules">
          <div>
            <span className="schedule-eyebrow">قوانین رزرو</span>
            <h2 className="h3">تنظیمات سانس‌ها</h2>
          </div>
          <form className="schedule-settings-form" onSubmit={saveSettings}>
            <label className="field">
              <span>مدت هر سانس</span>
              <select value={slotDuration} onChange={(event) => setSlotDuration(Number(event.target.value))}>
                <option value={30}>۳۰ دقیقه</option>
                <option value={45}>۴۵ دقیقه</option>
                <option value={60}>۶۰ دقیقه</option>
                <option value={90}>۹۰ دقیقه</option>
                <option value={120}>۱۲۰ دقیقه</option>
              </select>
            </label>
            <label className="field">
              <span>رزرو تا چند روز آینده باز باشد؟</span>
              <input type="number" dir="ltr" min={1} max={365} value={advanceBookingDays} onChange={(event) => setAdvanceBookingDays(Number(event.target.value))} required />
            </label>
            <label className="field">
              <span>حداقل فاصله تا شروع سانس (دقیقه)</span>
              <input type="number" dir="ltr" min={0} max={10080} step={15} value={minNoticeMinutes} onChange={(event) => setMinNoticeMinutes(Number(event.target.value))} required />
            </label>
            <button type="submit" className="btn btn-ghost" disabled={savingSettings}>
              {savingSettings ? "در حال ذخیره…" : "ذخیره قوانین رزرو"}
            </button>
          </form>
          <p className="schedule-rule-help">سانس‌ها از روی ساعات کاری، تعطیلی‌ها، مسدودسازی زمین و رزروهای ثبت‌شده محاسبه می‌شوند؛ نیازی نیست هر سانس را جداگانه بسازید.</p>
        </section>
      </section>

      <section className="panel schedule-section">
        <div className="schedule-section-heading">
          <div>
            <span className="schedule-eyebrow">۳ · تغییرات ثبت‌شده</span>
            <h2 className="h3">تعطیلی‌ها و ساعات ویژه</h2>
            <p className="muted">مواردی که با برنامه هفتگی تفاوت دارند.</p>
          </div>
          <span className="schedule-count">{new Intl.NumberFormat("fa-IR").format(closures.length)} مورد</span>
        </div>
        {closures.length === 0 ? (
          <div className="empty-state">هنوز تعطیلی یا ساعت ویژه‌ای ثبت نشده است.</div>
        ) : (
          <div className="schedule-closure-list">
            {closures.map((closure) => (
              <article className="schedule-closure-item" key={closure.id}>
                <div className="schedule-closure-icon" aria-hidden="true">{closure.type === 1 ? "×" : "◷"}</div>
                <div className="schedule-closure-copy">
                  <strong>{closure.type === 1 ? "تعطیلی کامل" : "ساعات کاری ویژه"}</strong>
                  <span>{toPersianDate(closure.startDate)}{closure.endDate !== closure.startDate ? ` تا ${toPersianDate(closure.endDate)}` : ""}</span>
                  {closure.type === 2 && closure.openTime && closure.closeTime ? <span>از {normalizeTime(closure.openTime)} تا {normalizeTime(closure.closeTime)}</span> : null}
                  <span>{closure.courtName ? `مخصوص ${closure.courtName}` : "تمام زمین‌های باشگاه"}</span>
                  {closure.reason ? <small>{closure.reason}</small> : null}
                </div>
                <button type="button" className="btn btn-ghost schedule-delete" onClick={() => deleteClosure(closure.id)} disabled={deletingId === closure.id}>
                  {deletingId === closure.id ? "…" : "حذف"}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

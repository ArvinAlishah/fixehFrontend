"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Notice } from "@/components/notice";
import { JalaliDateTimePicker } from "@/components/ui/jalali-date-picker";
import { TomanInput } from "@/components/ui/toman-input";
import { errorMessage } from "@/lib/errors";
import { apiMutate } from "@/lib/fetcher";

type Initial = {
  id: number;
  title: string;
  description: string | null;
  totalCost: number;
  costSplitType?: number;
  visibility?: number;
  requiredPlayersCount: number;
  minPlayers?: number;
  maxPlayers?: number;
  joinMode?: number;
  unfilledPolicy?: number;
  preferredStartAt: string | null;
  preferredEndAt?: string | null;
  registrationDeadline?: string | null;
  paymentDeadline?: string | null;
  cityId?: number | null;
  clubId?: number | null;
  rule?: unknown;
};

// زمان سرور UTC است؛ ورودی datetime-local زمان محلی می‌خواهد
function toLocal(iso: string | null | undefined) {
  if (!iso) return "";
  const d = new Date(/[Z+]/.test(iso) ? iso : `${iso}Z`);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

const SPLIT_OPTIONS = [
  { value: 1, title: "تقسیم مساوی", description: "هزینه زمین بین اعضای بازی به‌صورت مساوی تقسیم می‌شود." },
  { value: 2, title: "تعیین سهم دلخواه", description: "بعد از رزرو زمین و تأیید بازیکنان، سهم هر نفر را جداگانه وارد می‌کنی." },
  { value: 3, title: "پرداخت کامل با من", description: "تمام هزینه زمین را خودت پرداخت می‌کنی؛ بازیکنان سهمی ندارند." },
] as const;

export function MatchForm({ initial }: { initial?: Initial }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [start, setStart] = useState(() => toLocal(initial?.preferredStartAt));
  const [totalCost, setTotalCost] = useState(String(initial?.totalCost ?? 0));
  const [costSplitType, setCostSplitType] = useState<number>(initial?.costSplitType ?? 1);
  const [visibility, setVisibility] = useState<number>(initial?.visibility ?? 1);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const startValue = String(form.get("start") ?? start);
    setBusy(true);
    setError(null);
    try {
      const match = await apiMutate<{ id: number } | undefined>(initial ? `matches/${initial.id}` : "matches", {
        ...initial,
        preferredEndAt: initial?.preferredEndAt && initial.preferredStartAt && startValue
          ? new Date(new Date(startValue).getTime() + (Date.parse(String(initial.preferredEndAt)) - Date.parse(initial.preferredStartAt))).toISOString()
          : initial?.preferredEndAt ?? null,
        title: String(form.get("title")).trim(),
        description: String(form.get("description")).trim() || null,
        preferredStartAt: startValue ? new Date(startValue).toISOString() : null,
        totalCost: Number(totalCost || 0),
        costSplitType,
        visibility,
        requiredPlayersCount: Number(form.get("players")),
        minPlayers: initial?.minPlayers ?? 2,
        maxPlayers: initial?.maxPlayers ?? 4,
        joinMode: Number(form.get("joinMode")),
      }, initial ? "PUT" : "POST");
      router.push(`/matches/${initial?.id ?? match?.id}`);
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(false);
    }
  }

  return (
    <form className="match-create-form stack" onSubmit={submit}>
      <section className="match-form-section stack-sm">
        <div className="match-form-section-head">
          <span className="match-form-step">۱</span>
          <div>
            <h2 className="h3">اطلاعات بازی</h2>
            <p className="muted small">اول مشخصات اصلی بازی را وارد کن.</p>
          </div>
        </div>
        <label className="field">
          عنوان بازی
          <input name="title" defaultValue={initial?.title} placeholder="مثلاً بازی دوستانه عصر جمعه" required maxLength={200} />
        </label>
        <label className="field">
          توضیحات <span className="muted small">اختیاری</span>
          <textarea name="description" defaultValue={initial?.description ?? ""} maxLength={2000} rows={3} placeholder="سطح بازی، شرایط حضور یا توضیحات لازم…" />
        </label>
        <div className="field">
          <label htmlFor="match-start">زمان پیشنهادی بازی</label>
          <JalaliDateTimePicker id="match-start" value={start} onChange={setStart} />
          <input type="hidden" name="start" value={start} />
          <p className="muted small">بعداً می‌توانی زمین و سانس قطعی را انتخاب کنی.</p>
        </div>
      </section>

      <section className="match-form-section stack-sm">
        <div className="match-form-section-head">
          <span className="match-form-step">۲</span>
          <div>
            <h2 className="h3">هزینه و سهم بازیکنان</h2>
            <p className="muted small">از همین ابتدا روشن کن هزینه بازی چطور پرداخت می‌شود.</p>
          </div>
        </div>
        <div className="field">
          <label htmlFor="match-total-cost">هزینه تقریبی کل بازی</label>
          <TomanInput id="match-total-cost" value={totalCost} onChange={setTotalCost} />
          <span className="muted small">هزینه نهایی پس از انتخاب زمین و سانس مشخص می‌شود.</span>
        </div>
        <fieldset className="match-split-fieldset">
          <legend>روش تقسیم هزینه</legend>
          <div className="match-split-options">
            {SPLIT_OPTIONS.map((option) => (
              <label key={option.value} className={`match-split-option${costSplitType === option.value ? " is-selected" : ""}`}>
                <input
                  type="radio"
                  name="costSplitType"
                  value={option.value}
                  checked={costSplitType === option.value}
                  onChange={() => setCostSplitType(option.value)}
                />
                <span className="match-split-radio" aria-hidden="true" />
                <span className="match-split-copy">
                  <strong>{option.title}</strong>
                  <small>{option.description}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section className="match-form-section stack-sm">
        <div className="match-form-section-head">
          <span className="match-form-step">۳</span>
          <div>
            <h2 className="h3">ظرفیت و نحوه ورود</h2>
            <p className="muted small">مشخص کن چند بازیکن دیگر لازم داری و ورودشان چطور تأیید شود.</p>
          </div>
        </div>
        <label className="field">
          چند بازیکن دیگر لازم داری؟
          <select name="players" defaultValue={String(initial?.requiredPlayersCount ?? 3)}>
            <option value="1">۱ بازیکن</option>
            <option value="2">۲ بازیکن</option>
            <option value="3">۳ بازیکن</option>
          </select>
        </label>
        <label className="field">
          نحوه پیوستن
          <select name="joinMode" defaultValue={String(initial?.joinMode ?? 1)}>
            <option value="1">ورود خودکار؛ بدون نیاز به تأیید من</option>
            <option value="2">ورود با تأیید من</option>
          </select>
        </label>
        <label className="field">
          نمایش بازی
          <select value={String(visibility)} onChange={(event) => setVisibility(Number(event.target.value))}>
            <option value="1">عمومی؛ همه بازیکنان می‌توانند پیدایش کنند</option>
            <option value="2">خصوصی؛ فقط با لینک دعوت</option>
          </select>
        </label>
      </section>

      {error ? <Notice tone="error">{error}</Notice> : null}
      <div className="match-form-submit">
        <button type="submit" className="btn btn-primary btn-lg" disabled={busy || !start}>
          {busy ? "در حال ثبت بازی…" : initial ? "ذخیره تغییرات" : "ساخت بازی و ادامه"}
        </button>
        <p className="muted small">پس از ساخت، به صفحه بازی می‌روی و می‌توانی زمین را انتخاب کنی.</p>
      </div>
    </form>
  );
}

"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import { TournamentStatusBadge } from "@/components/tournaments/tournament-badges";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { scrollToTop } from "@/lib/scroll";
import { errorMessage } from "@/lib/errors";
import { formatCount, formatDateTime, formatPrice, parseApiDateTime } from "@/lib/format";
import {
  apiDateTimeToInputValue,
  inputValueToApiDateTime,
  SKILL_LABELS,
  TournamentMatchStatus,
  TournamentStatus,
  TournamentTeamStatus,
  useTournamentDetail,
  type TournamentCard,
  type TournamentDetail,
  type TournamentFormat,
  type TournamentMatch,
  type TournamentPaged,
  type TournamentTeam,
  type TournamentUpsertPayload,
} from "@/lib/tournaments";
import { useClubCourts } from "@/lib/owner-hooks";
import type { RentalOwnerDashboard } from "@/lib/types";
import "@/components/tournaments/tournaments.css";

type Feedback = { tone: "success" | "error"; text: string };

const SKILL_OPTIONS = [
  { value: "", label: "بدون محدودیت" },
  ...Object.entries(SKILL_LABELS).map(([value, label]) => ({ value, label })),
];

const GENDER_OPTIONS = [
  { value: "", label: "بدون محدودیت" },
  { value: "1", label: "مردانه" },
  { value: "2", label: "زنانه" },
];

type FormState = {
  title: string;
  description: string;
  bannerUrl: string;
  format: string;
  startDate: string;
  endDate: string;
  registrationDeadline: string;
  minTeams: string;
  maxTeams: string;
  entryFee: string;
  prizeDescription: string;
  requiredGender: string;
  minSkillLevel: string;
  maxSkillLevel: string;
};

const EMPTY_FORM: FormState = {
  title: "",
  description: "",
  bannerUrl: "",
  format: "1",
  startDate: "",
  endDate: "",
  registrationDeadline: "",
  minTeams: "4",
  maxTeams: "16",
  entryFee: "0",
  prizeDescription: "",
  requiredGender: "",
  minSkillLevel: "",
  maxSkillLevel: "",
};

// فرم ساخت/ویرایش تورنمنت؛ برای ویرایش، اطلاعات از جزئیات عمومی خوانده می‌شود (برای مدیر قابل مشاهده است)
function TournamentForm({
  clubId,
  editingId,
  onDone,
}: {
  clubId: number;
  editingId: number | null;
  onDone: () => Promise<unknown>;
}) {
  const { data: existing } = useSWR<TournamentDetail>(
    editingId !== null ? proxyPath(`tournaments/${editingId}`) : null,
    apiFetcher,
  );

  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [openNow, setOpenNow] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [hydratedFor, setHydratedFor] = useState<number | null>(null);

  // هنگام ویرایش، فرم با داده‌های موجود پر می‌شود (یک‌بار برای هر شناسه)
  if (editingId !== null && existing && hydratedFor !== existing.card.id) {
    const card = existing.card;
    setHydratedFor(card.id);
    setForm({
      title: card.title,
      description: existing.description ?? "",
      bannerUrl: card.bannerUrl ?? "",
      format: String(card.format),
      startDate: apiDateTimeToInputValue(card.startDate),
      endDate: apiDateTimeToInputValue(card.endDate),
      registrationDeadline: apiDateTimeToInputValue(card.registrationDeadline),
      minTeams: "4",
      maxTeams: String(card.maxTeams),
      entryFee: String(card.entryFee),
      prizeDescription: card.prizeDescription ?? "",
      requiredGender: card.requiredGender === null ? "" : String(card.requiredGender),
      minSkillLevel: card.minSkillLevel === null ? "" : String(card.minSkillLevel),
      maxSkillLevel: card.maxSkillLevel === null ? "" : String(card.maxSkillLevel),
    });
  }

  function update<K extends keyof FormState>(key: K, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const startDate = inputValueToApiDateTime(form.startDate);
    const endDate = inputValueToApiDateTime(form.endDate);
    const deadline = inputValueToApiDateTime(form.registrationDeadline);
    const minTeams = Number(form.minTeams);
    const maxTeams = Number(form.maxTeams);
    const entryFee = Number(form.entryFee);

    if (!form.title.trim()) return setFeedback({ tone: "error", text: "عنوان تورنمنت را بنویسید." });
    if (!startDate || !endDate || !deadline)
      return setFeedback({ tone: "error", text: "هر سه تاریخ (شروع، پایان و مهلت ثبت‌نام) را کامل کنید." });
    if (!Number.isInteger(minTeams) || !Number.isInteger(maxTeams) || minTeams < 2 || maxTeams < 2)
      return setFeedback({ tone: "error", text: "حداقل و حداکثر تیم باید عددی بین ۲ تا ۶۴ باشد." });
    if (minTeams > maxTeams)
      return setFeedback({ tone: "error", text: "حداقل تیم‌ها نمی‌تواند از حداکثر بیشتر باشد." });
    if (!Number.isFinite(entryFee) || entryFee < 0)
      return setFeedback({ tone: "error", text: "ورودیه معتبر نیست." });

    const payload: TournamentUpsertPayload = {
      clubId,
      title: form.title.trim(),
      format: Number(form.format) as TournamentFormat,
      startDate,
      endDate,
      registrationDeadline: deadline,
      minTeams,
      maxTeams,
      entryFee,
      description: form.description.trim() || null,
      bannerUrl: form.bannerUrl.trim() || null,
      prizeDescription: form.prizeDescription.trim() || null,
      requiredGender: form.requiredGender ? Number(form.requiredGender) : null,
      minSkillLevel: form.minSkillLevel ? Number(form.minSkillLevel) : null,
      maxSkillLevel: form.maxSkillLevel ? Number(form.maxSkillLevel) : null,
    };

    setIsBusy(true);
    setFeedback(null);
    try {
      if (editingId !== null) {
        await apiMutate(`manage/tournaments/${editingId}`, payload, "PUT");
        setFeedback({ tone: "success", text: "تغییرات تورنمنت ذخیره شد." });
      } else {
        const newId = await apiMutate<number>("manage/tournaments", payload);
        if (openNow && typeof newId === "number") {
          await apiMutate(`manage/tournaments/${newId}/open-registration`, {});
        }
        setFeedback({
          tone: "success",
          text: openNow
            ? "تورنمنت ساخته و ثبت‌نام آن باز شد."
            : "تورنمنت به‌صورت پیش‌نویس ساخته شد؛ تا باز کردن ثبت‌نام در فهرست دیده نمی‌شود.",
        });
      }
      await onDone();
    } catch (error) {
      setFeedback({ tone: "error", text: errorMessage(error) });
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <form className="panel stack-sm" onSubmit={handleSubmit} aria-label={editingId === null ? "ساخت تورنمنت" : "ویرایش تورنمنت"}>
      <h3 className="h4">{editingId === null ? "تورنمنت جدید" : "ویرایش تورنمنت"}</h3>

      <div className="form-grid">
        <div className="field">
          <label htmlFor="tournament-form-title">عنوان</label>
          <input id="tournament-form-title" required maxLength={200} value={form.title}
            onChange={(event) => update("title", event.target.value)} placeholder="مثلاً جام پایتخت" />
        </div>
        <div className="field">
          <label htmlFor="tournament-form-format">قالب</label>
          <select id="tournament-form-format" value={form.format} onChange={(event) => update("format", event.target.value)}>
            <option value="1">حذفی</option>
            <option value="2">لیگی (همه با همه)</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="tournament-form-start">شروع</label>
          <input id="tournament-form-start" type="datetime-local" dir="ltr" required value={form.startDate}
            onChange={(event) => update("startDate", event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="tournament-form-end">پایان</label>
          <input id="tournament-form-end" type="datetime-local" dir="ltr" required value={form.endDate}
            onChange={(event) => update("endDate", event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="tournament-form-deadline">مهلت ثبت‌نام</label>
          <input id="tournament-form-deadline" type="datetime-local" dir="ltr" required value={form.registrationDeadline}
            onChange={(event) => update("registrationDeadline", event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="tournament-form-min-teams">حداقل تیم</label>
          <input id="tournament-form-min-teams" type="number" min={2} max={64} dir="ltr" required value={form.minTeams}
            onChange={(event) => update("minTeams", event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="tournament-form-max-teams">حداکثر تیم</label>
          <input id="tournament-form-max-teams" type="number" min={2} max={64} dir="ltr" required value={form.maxTeams}
            onChange={(event) => update("maxTeams", event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="tournament-form-entry-fee">ورودیه هر تیم (تومان)</label>
          <input id="tournament-form-entry-fee" type="number" min={0} step={1000} dir="ltr" required value={form.entryFee}
            onChange={(event) => update("entryFee", event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="tournament-form-gender">جنسیت</label>
          <select id="tournament-form-gender" value={form.requiredGender}
            onChange={(event) => update("requiredGender", event.target.value)}>
            {GENDER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="tournament-form-min-skill">حداقل سطح مهارت</label>
          <select id="tournament-form-min-skill" value={form.minSkillLevel}
            onChange={(event) => update("minSkillLevel", event.target.value)}>
            {SKILL_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="tournament-form-max-skill">حداکثر سطح مهارت</label>
          <select id="tournament-form-max-skill" value={form.maxSkillLevel}
            onChange={(event) => update("maxSkillLevel", event.target.value)}>
            {SKILL_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="tournament-form-banner">آدرس تصویر بنر (اختیاری)</label>
          <input id="tournament-form-banner" type="url" maxLength={1000} dir="ltr" value={form.bannerUrl}
            onChange={(event) => update("bannerUrl", event.target.value)} placeholder="https://…" />
        </div>
        <div className="field">
          <label htmlFor="tournament-form-prize">جوایز (اختیاری)</label>
          <input id="tournament-form-prize" maxLength={1000} value={form.prizeDescription}
            onChange={(event) => update("prizeDescription", event.target.value)} placeholder="مثلاً جام قهرمانی + ۵ میلیون تومان" />
        </div>
      </div>

      <div className="field">
        <label htmlFor="tournament-form-description">توضیحات (اختیاری)</label>
        <textarea id="tournament-form-description" rows={4} maxLength={2000} value={form.description}
          onChange={(event) => update("description", event.target.value)} />
      </div>

      {editingId === null ? (
        <label className="row small" style={{ gap: 8 }}>
          <input type="checkbox" checked={openNow} onChange={(event) => setOpenNow(event.target.checked)} />
          ثبت‌نام بلافاصله باز شود (پیش‌نویس در فهرست عمومی و این صفحه دیده نمی‌شود)
        </label>
      ) : null}

      {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}

      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={isBusy}>
          {isBusy ? "در حال ذخیره…" : editingId === null ? "ساخت تورنمنت" : "ذخیره تغییرات"}
        </button>
      </div>
    </form>
  );
}

// ادیتور سیدها: هر تیم یک ورودی عددی؛ مقادیر تکراری از سمت سرور رد می‌شوند
function SeedsEditor({
  tournamentId,
  teams,
  onDone,
}: {
  tournamentId: number;
  teams: TournamentTeam[];
  onDone: () => Promise<unknown>;
}) {
  const [seeds, setSeeds] = useState<Record<number, string>>(() =>
    Object.fromEntries(teams.map((team) => [team.id, team.seed === null ? "" : String(team.seed)])),
  );
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const payload = teams
      .map((team) => ({ teamId: team.id, seed: Number(seeds[team.id]) }))
      .filter((item) => Number.isInteger(item.seed) && item.seed >= 1 && item.seed <= 64);
    if (payload.length !== teams.length) {
      setFeedback({ tone: "error", text: "سید همه‌ی تیم‌ها را بین ۱ تا ۶۴ وارد کنید (خالی نباشد)." });
      return;
    }
    setIsBusy(true);
    setFeedback(null);
    try {
      await apiMutate(`manage/tournaments/${tournamentId}/seeds`, { seeds: payload }, "PUT");
      setFeedback({ tone: "success", text: "سیدها ذخیره شد." });
      await onDone();
    } catch (error) {
      setFeedback({ tone: "error", text: errorMessage(error) });
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <form className="tournament-manager-section" onSubmit={handleSubmit} aria-label="ویرایش سیدها">
      <h4 className="h4">سید تیم‌ها</h4>
      <p className="small muted">تیم‌های بدون سید هنگام شروع، به‌صورت قرعه‌چه‌تایی چیده می‌شوند.</p>
      <ul className="tournament-seeds-list">
        {teams.map((team) => (
          <li key={team.id} className="tournament-seed-row">
            <span className="grow">{team.name}</span>
            <label className="sr-only" htmlFor={`seed-${team.id}`}>سید تیم {team.name}</label>
            <input
              id={`seed-${team.id}`}
              type="number"
              min={1}
              max={64}
              dir="ltr"
              value={seeds[team.id] ?? ""}
              onChange={(event) => setSeeds((current) => ({ ...current, [team.id]: event.target.value }))}
            />
          </li>
        ))}
      </ul>
      {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}
      <button type="submit" className="btn btn-primary" disabled={isBusy}>
        {isBusy ? "در حال ذخیره…" : "ذخیره سیدها"}
      </button>
    </form>
  );
}

// زمان‌بندی یک بازی: انتخاب زمین و بازه‌ی زمانی
function ScheduleForm({
  tournamentId,
  match,
  clubId,
  onDone,
}: {
  tournamentId: number;
  match: TournamentMatch;
  clubId: number;
  onDone: () => Promise<unknown>;
}) {
  const { data: courts } = useClubCourts(clubId);
  const [courtId, setCourtId] = useState(match.courtId !== null ? String(match.courtId) : "");
  const [start, setStart] = useState(apiDateTimeToInputValue(match.scheduledStart));
  const [end, setEnd] = useState(apiDateTimeToInputValue(match.scheduledEnd));
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const startTime = inputValueToApiDateTime(start);
    const endTime = inputValueToApiDateTime(end);
    if (!courtId || !startTime || !endTime) {
      setFeedback({ tone: "error", text: "زمین و بازه‌ی زمانی را کامل کنید." });
      return;
    }
    setIsBusy(true);
    setFeedback(null);
    try {
      await apiMutate(
        `manage/tournaments/${tournamentId}/matches/${match.id}/schedule`,
        { courtId: Number(courtId), startTime, endTime },
        "PUT",
      );
      setFeedback({ tone: "success", text: "زمان‌بندی بازی ذخیره شد." });
      await onDone();
    } catch (error) {
      setFeedback({ tone: "error", text: errorMessage(error) });
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <form className="tournament-sets-editor" onSubmit={handleSubmit} aria-label="زمان‌بندی بازی">
      <div className="form-grid">
        <div className="field">
          <label htmlFor={`schedule-court-${match.id}`}>زمین</label>
          <select id={`schedule-court-${match.id}`} value={courtId} onChange={(event) => setCourtId(event.target.value)}>
            <option value="">انتخاب زمین</option>
            {courts?.map((court) => (
              <option key={court.id} value={court.id}>{court.name}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`schedule-start-${match.id}`}>شروع</label>
          <input id={`schedule-start-${match.id}`} type="datetime-local" dir="ltr" value={start}
            onChange={(event) => setStart(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor={`schedule-end-${match.id}`}>پایان</label>
          <input id={`schedule-end-${match.id}`} type="datetime-local" dir="ltr" value={end}
            onChange={(event) => setEnd(event.target.value)} />
        </div>
      </div>
      {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}
      <button type="submit" className="btn btn-primary" disabled={isBusy}>
        {isBusy ? "در حال ذخیره…" : "ذخیره زمان‌بندی"}
      </button>
    </form>
  );
}

// ثبت نتیجه: ۲ یا ۳ ست با امتیاز ۰ تا ۷
function ResultForm({
  tournamentId,
  match,
  onDone,
}: {
  tournamentId: number;
  match: TournamentMatch;
  onDone: () => Promise<unknown>;
}) {
  const [sets, setSets] = useState<{ team1: string; team2: string }[]>([
    { team1: "", team2: "" },
    { team1: "", team2: "" },
  ]);
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  function updateSet(index: number, side: "team1" | "team2", value: string) {
    setSets((current) => current.map((set, i) => (i === index ? { ...set, [side]: value } : set)));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = sets.map((set) => ({ team1: Number(set.team1), team2: Number(set.team2) }));
    if (parsed.some((set) => !Number.isInteger(set.team1) || !Number.isInteger(set.team2) || set.team1 < 0 || set.team1 > 7 || set.team2 < 0 || set.team2 > 7)) {
      setFeedback({ tone: "error", text: "امتیاز هر ست باید عددی بین ۰ تا ۷ باشد." });
      return;
    }
    setIsBusy(true);
    setFeedback(null);
    try {
      await apiMutate(`manage/tournaments/${tournamentId}/matches/${match.id}/result`, { sets: parsed });
      setFeedback({ tone: "success", text: "نتیجه‌ی بازی ثبت شد." });
      await onDone();
    } catch (error) {
      setFeedback({ tone: "error", text: errorMessage(error) });
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <form className="tournament-sets-editor" onSubmit={handleSubmit} aria-label="ثبت نتیجه‌ی بازی">
      <p className="small muted">بازی از ۳ ست، برد با ۲ ست؛ هر ست ۰ تا ۷ گیم.</p>
      {sets.map((set, index) => (
        <div key={index} className="tournament-set-inputs">
          <span className="small">{match.team1Name}</span>
          <label className="sr-only" htmlFor={`result-${match.id}-${index}-1`}>ست {index + 1} تیم ۱</label>
          <input id={`result-${match.id}-${index}-1`} type="number" min={0} max={7} dir="ltr" value={set.team1}
            onChange={(event) => updateSet(index, "team1", event.target.value)} />
          <span aria-hidden="true">-</span>
          <label className="sr-only" htmlFor={`result-${match.id}-${index}-2`}>ست {index + 1} تیم ۲</label>
          <input id={`result-${match.id}-${index}-2`} type="number" min={0} max={7} dir="ltr" value={set.team2}
            onChange={(event) => updateSet(index, "team2", event.target.value)} />
          <span className="small">{match.team2Name}</span>
          {sets.length > 2 ? (
            <button type="button" className="btn btn-ghost" onClick={() => setSets((current) => current.filter((_, i) => i !== index))}>
              حذف ست
            </button>
          ) : null}
        </div>
      ))}
      {sets.length < 3 ? (
        <button type="button" className="btn btn-ghost" onClick={() => setSets((current) => [...current, { team1: "", team2: "" }])}>
          افزودن ست
        </button>
      ) : null}
      {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}
      <button type="submit" className="btn btn-primary" disabled={isBusy}>
        {isBusy ? "در حال ثبت…" : "ثبت نتیجه"}
      </button>
    </form>
  );
}

function MatchAdminRow({
  tournamentId,
  clubId,
  match,
  onDone,
}: {
  tournamentId: number;
  clubId: number;
  match: TournamentMatch;
  onDone: () => Promise<unknown>;
}) {
  const [mode, setMode] = useState<"none" | "schedule" | "result" | "walkover">("none");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const teamsReady = match.team1Id !== null && match.team2Id !== null;
  const openForActions = match.status === TournamentMatchStatus.Pending || match.status === TournamentMatchStatus.Scheduled;
  const canRecord = teamsReady && openForActions;

  async function walkover(winnerTeamId: number) {
    if (!window.confirm("نتیجه با انصراف حریف ثبت شود؟")) return;
    setIsBusy(true);
    setError(null);
    try {
      await apiMutate(`manage/tournaments/${tournamentId}/matches/${match.id}/walkover`, { winnerTeamId });
      await onDone();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <li className="tournament-match-admin">
      <p className="meta-row" style={{ margin: 0 }}>
        <strong>{match.team1Name ?? "تیم نامشخص"} — {match.team2Name ?? "تیم نامشخص"}</strong>
        <span className="muted small">دور {formatCount(match.round)}</span>
        {match.scheduledStart ? (
          <span className="small muted">
            {formatDateTime(parseApiDateTime(match.scheduledStart))}
            {match.courtName ? ` · زمین ${match.courtName}` : ""}
          </span>
        ) : (
          <span className="small muted">بدون زمان‌بندی</span>
        )}
      </p>
      {match.sets.length > 0 ? (
        <p className="tournament-match-sets" style={{ margin: 0 }} aria-label="نتایج ست‌ها">
          {match.sets.map((set, index) => (
            <span key={index} className="tournament-set" dir="ltr">{set.team1}-{set.team2}</span>
          ))}
        </p>
      ) : null}
      {canRecord ? (
        <div className="row">
          <button type="button" className="btn btn-ghost" aria-expanded={mode === "schedule"} onClick={() => setMode(mode === "schedule" ? "none" : "schedule")}>
            زمان‌بندی
          </button>
          <button type="button" className="btn btn-ghost" aria-expanded={mode === "result"} onClick={() => setMode(mode === "result" ? "none" : "result")}>
            ثبت نتیجه
          </button>
          <button type="button" className="btn btn-ghost" disabled={isBusy} onClick={() => walkover(match.team1Id!)}>
            برد {match.team1Name} با انصراف
          </button>
          <button type="button" className="btn btn-ghost" disabled={isBusy} onClick={() => walkover(match.team2Id!)}>
            برد {match.team2Name} با انصراف
          </button>
        </div>
      ) : null}
      {error ? <span className="small" role="alert" style={{ color: "var(--danger)" }}>{error}</span> : null}
      {mode === "schedule" ? <ScheduleForm tournamentId={tournamentId} match={match} clubId={clubId} onDone={onDone} /> : null}
      {mode === "result" ? <ResultForm tournamentId={tournamentId} match={match} onDone={onDone} /> : null}
    </li>
  );
}

// پنل مدیریت یک تورنمنت: تیم‌ها + سیدها و بازی‌ها بر اساس وضعیت
function TournamentManagePanel({
  tournamentId,
  clubId,
}: {
  tournamentId: number;
  clubId: number;
}) {
  const { data, error, isLoading, mutate } = useTournamentDetail(tournamentId);
  const refresh = () => mutate();

  if (isLoading) return <p className="muted small" role="status">در حال دریافت اطلاعات…</p>;
  if (error) return <Notice tone="error">{errorMessage(error)}</Notice>;
  if (!data) return null;

  const { card, teams, matches, cancelReason } = data;
  const registeredTeams = teams.filter((team) => team.status === TournamentTeamStatus.Registered);

  return (
    <div className="tournament-manager-section stack-sm">
      <p className="small muted">
        {formatCount(card.teamsCount)} از {formatCount(card.maxTeams)} تیم
        {cancelReason ? ` · دلیل لغو: ${cancelReason}` : ""}
      </p>

      {(card.status === TournamentStatus.RegistrationOpen || card.status === TournamentStatus.RegistrationClosed) ? (
        <SeedsEditor tournamentId={tournamentId} teams={teams} onDone={refresh} />
      ) : null}

      {card.status === TournamentStatus.InProgress && matches.length > 0 ? (
        <section className="stack-sm" aria-label="بازی‌های تورنمنت">
          <h4 className="h4">بازی‌ها</h4>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 10 }}>
            {matches.map((match) => (
              <MatchAdminRow
                key={match.id}
                tournamentId={tournamentId}
                clubId={clubId}
                match={match}
                onDone={refresh}
              />
            ))}
          </ul>
        </section>
      ) : null}

      {card.status === TournamentStatus.Completed && registeredTeams.length === 0 ? (
        <p className="small muted">این تورنمنت بدون تیم تأییدشده به پایان رسیده است.</p>
      ) : null}

      {registeredTeams.length > 0 ? (
        <section className="stack-sm" aria-label="تیم‌های ثبت‌نام‌شده">
          <h4 className="h4">تیم‌ها</h4>
          <ul className="tournament-seeds-list">
            {registeredTeams.map((team) => (
              <li key={team.id} className="tournament-seed-row">
                <span className="grow">{team.name}</span>
                {team.seed !== null ? <span className="chip">سید {formatCount(team.seed)}</span> : null}
                {team.finalPlacement !== null ? <span className="chip">مقام {formatCount(team.finalPlacement)}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

// لغو تورنمنت با دلیل؛ ورودیه همه‌ی تیم‌ها برمی‌گردد
function CancelTournamentButton({ tournamentId, onDone }: { tournamentId: number; onDone: () => Promise<unknown> }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (reason.trim().length < 3) {
      setError("دلیل لغو را بنویسید (حداقل ۳ حرف).");
      return;
    }
    setIsBusy(true);
    setError(null);
    try {
      await apiMutate(`manage/tournaments/${tournamentId}/cancel`, { reason: reason.trim() });
      setOpen(false);
      setReason("");
      await onDone();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setIsBusy(false);
    }
  }

  if (!open) {
    return (
      <button type="button" className="btn btn-danger" onClick={() => setOpen(true)}>لغو تورنمنت</button>
    );
  }

  return (
    <form className="tournament-sets-editor" onSubmit={handleSubmit}>
      <div className="field">
        <label htmlFor={`cancel-reason-${tournamentId}`}>دلیل لغو (به تیم‌ها اعلام می‌شود)</label>
        <textarea id={`cancel-reason-${tournamentId}`} rows={2} maxLength={1000} value={reason}
          onChange={(event) => setReason(event.target.value)} autoFocus />
      </div>
      {error ? <span className="small" role="alert" style={{ color: "var(--danger)" }}>{error}</span> : null}
      <div className="row">
        <button type="submit" className="btn btn-danger" disabled={isBusy}>
          {isBusy ? "در حال لغو…" : "تأیید لغو"}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>انصراف</button>
      </div>
    </form>
  );
}

export function TournamentManager({ clubId: clubIdProp }: { clubId?: number }) {
  // در پنل باشگاه، شناسه‌ی باشگاه از داشبورد مالک می‌آید؛ در پنل ادمین صریحاً داده می‌شود
  const isOwnerVariant = clubIdProp === undefined;
  const { data: dashboard, error: dashboardError, isLoading: isDashboardLoading } = useSWR<RentalOwnerDashboard>(
    isOwnerVariant ? proxyPath("rental-owner/dashboard") : null,
    apiFetcher,
  );
  const clubId = isOwnerVariant ? dashboard?.clubId ?? null : (clubIdProp as number);

  const listKey = clubId === null ? null : proxyPath(`tournaments?clubId=${clubId}&pageSize=50`);
  const { data, error, isLoading, mutate } = useSWR<TournamentPaged>(listKey, apiFetcher, { keepPreviousData: true });

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [actionId, setActionId] = useState<number | null>(null);

  const refresh = () => mutate();

  if (isOwnerVariant) {
    if (dashboardError) return <Notice tone="error">{errorMessage(dashboardError)}</Notice>;
    if (isDashboardLoading) return <p className="muted" role="status">در حال دریافت اطلاعات…</p>;
    if (clubId === null) {
      return (
        <div className="empty-state stack-sm">
          <h2 className="h4">ابتدا باشگاه خود را ثبت کنید</h2>
          <p className="muted">تورنمنت‌ها پس از ثبت و تأیید باشگاه قابل تعریف هستند.</p>
          <div>
            <Link className="btn btn-primary" href="/panel/club">ثبت باشگاه</Link>
          </div>
        </div>
      );
    }
  }

  async function runAction(id: number, path: string, successText: string) {
    setActionId(id);
    setFeedback(null);
    try {
      await apiMutate(path, {});
      setFeedback({ tone: "success", text: successText });
      await mutate();
    } catch (caught) {
      setFeedback({ tone: "error", text: errorMessage(caught) });
    } finally {
      setActionId(null);
    }
  }

  const tournaments = data?.items ?? [];

  function startEdit(tournament: TournamentCard) {
    setEditingId(tournament.id);
    setShowForm(true);
    setFeedback(null);
    scrollToTop();
  }

  function openCreate() {
    setEditingId(null);
    setShowForm(true);
    setFeedback(null);
  }

  return (
    <div className="stack">
      <div className="row between">
        <p className="muted small">
          فهرست فقط تورنمنت‌های منتشرشده را نشان می‌دهد؛ پیش‌نویس‌ها پس از باز شدن ثبت‌نام دیده می‌شوند.
        </p>
        <button type="button" className="btn btn-primary" onClick={openCreate}>تورنمنت جدید</button>
      </div>

      {showForm ? (
        <TournamentForm
          key={editingId ?? "new"}
          clubId={clubId as number}
          editingId={editingId}
          onDone={async () => {
            await refresh();
            setShowForm(false);
            setEditingId(null);
          }}
        />
      ) : null}

      {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}
      {error ? <Notice tone="error">{errorMessage(error)}</Notice> : null}
      {isLoading ? <p className="muted" role="status">در حال دریافت تورنمنت‌ها…</p> : null}

      {data && tournaments.length === 0 ? (
        <div className="empty-state">
          <p className="muted">هنوز تورنمنتی برای این باشگاه ثبت نشده است.</p>
        </div>
      ) : null}

      <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 16 }}>
        {tournaments.map((tournament) => {
          const isBusy = actionId === tournament.id;
          const status = tournament.status;
          return (
            <li key={tournament.id} className="tournament-manager-item">
              <div className="tournament-manager-item-head">
                <div className="stack-sm" style={{ gap: 4 }}>
                  <strong>{tournament.title}</strong>
                  <span className="small muted">
                    {formatDateTime(parseApiDateTime(tournament.startDate))} تا{" "}
                    {formatDateTime(parseApiDateTime(tournament.endDate))}
                  </span>
                  <span className="meta-row small">
                    <span className="muted">{formatCount(tournament.teamsCount)} از {formatCount(tournament.maxTeams)} تیم</span>
                    <span className="muted">{tournament.entryFee === 0 ? "ورودی رایگان" : formatPrice(tournament.entryFee)}</span>
                  </span>
                </div>
                <TournamentStatusBadge status={status} />
              </div>

              <div className="tournament-manager-actions">
                {status === TournamentStatus.Draft ? (
                  <button type="button" className="btn btn-primary" disabled={isBusy}
                    onClick={() => runAction(tournament.id, `manage/tournaments/${tournament.id}/open-registration`, "ثبت‌نام باز شد.")}>
                    باز کردن ثبت‌نام
                  </button>
                ) : null}
                {status === TournamentStatus.RegistrationOpen ? (
                  <>
                    <button type="button" className="btn btn-primary" disabled={isBusy}
                      onClick={() => runAction(tournament.id, `manage/tournaments/${tournament.id}/close-registration`, "ثبت‌نام بسته شد.")}>
                      بستن ثبت‌نام
                    </button>
                    <button type="button" className="btn btn-ghost" onClick={() => startEdit(tournament)}>ویرایش</button>
                  </>
                ) : null}
                {status === TournamentStatus.Draft ? (
                  <button type="button" className="btn btn-ghost" onClick={() => startEdit(tournament)}>ویرایش</button>
                ) : null}
                {status === TournamentStatus.RegistrationClosed ? (
                  <button type="button" className="btn btn-primary" disabled={isBusy}
                    onClick={() => runAction(tournament.id, `manage/tournaments/${tournament.id}/start`, "تورنمنت شروع شد و جدول بازی‌ها ساخته شد.")}>
                    شروع تورنمنت
                  </button>
                ) : null}
                {status !== TournamentStatus.Completed && status !== TournamentStatus.Cancelled ? (
                  <CancelTournamentButton tournamentId={tournament.id} onDone={refresh} />
                ) : null}
                <button
                  type="button"
                  className="btn btn-ghost"
                  aria-expanded={expandedId === tournament.id}
                  onClick={() => setExpandedId(expandedId === tournament.id ? null : tournament.id)}
                >
                  {expandedId === tournament.id ? "بستن جزئیات" : "مدیریت و جزئیات"}
                </button>
                <Link className="btn btn-ghost" href={`/tournaments/${tournament.id}`}>مشاهده در سایت</Link>
              </div>

              {expandedId === tournament.id ? (
                <TournamentManagePanel tournamentId={tournament.id} clubId={clubId as number} />
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

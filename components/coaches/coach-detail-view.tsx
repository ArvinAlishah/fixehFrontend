"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import useSWR, { mutate } from "swr";
import { Notice } from "@/components/notice";
import { useToast } from "@/components/toast/toast-provider";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/ui/state-views";
import { ApiError, errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { formatCount, formatDateTime, formatPrice, parseApiDateTime } from "@/lib/format";
import type { CoachDetail } from "@/lib/coaches";
import { CoachAvatar } from "./coach-list";
import "./coaches.css";

export function CoachDetailView({ id }: { id: number }) {
  const toast = useToast();
  const key = proxyPath(`coaches/${id}`);
  const { data, error, isLoading, mutate: reload } = useSWR<CoachDetail>(key, apiFetcher);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");

  if (isLoading) {
    return (
      <div className="detail-layout">
        <div className="detail-main"><ListSkeleton rows={4} label="در حال دریافت اطلاعات مربی…" /></div>
        <div className="detail-aside"><ListSkeleton rows={2} label="در حال دریافت اطلاعات مربی…" /></div>
      </div>
    );
  }
  if (error) {
    if (error instanceof ApiError && error.status === 404) {
      return (
        <EmptyState
          title="این مربی پیدا نشد"
          description="ممکن است پروفایل حذف شده یا هنوز تأیید نشده باشد."
          action={<Link className="btn btn-primary" href="/coaches">بازگشت به فهرست مربیان</Link>}
        />
      );
    }
    return <ErrorState error={error} onRetry={() => void reload()} />;
  }
  if (!data) return null;

  async function act(run: () => Promise<unknown>, success: string) {
    setBusy(true);
    setActionError(null);
    try {
      await run();
      await mutate(key);
      toast.success(success);
    } catch (e) {
      const message = errorMessage(e);
      setActionError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  const { card } = data;

  return (
    <div className="detail-layout">
      <div className="detail-main stack">
        <header className="coach-head">
          <CoachAvatar name={card.name} url={card.avatarUrl} />
          <div>
            <h1>{card.name}</h1>
            <p className="muted">{card.specialization} • {card.cityName ?? "—"}</p>
          </div>
        </header>
        <p className="meta-row">
          <span>{formatCount(card.experienceYears)} سال سابقه</span>
          <span>{formatCount(card.totalStudents)} دانش‌آموز</span>
          {card.reviewCount > 0 ? <span>★ {formatCount(Number(card.averageRating.toFixed(1)))} ({formatCount(card.reviewCount)} نظر)</span> : null}
        </p>
        {data.biography ? <p className="lead">{data.biography}</p> : null}

        <section className="stack-sm" aria-labelledby="coach-reviews">
          <h2 id="coach-reviews" className="h3">نظرات</h2>
          {data.reviews.length === 0 ? (
            <p className="muted">هنوز نظری ثبت نشده است.{data.isStudent ? " اولین نظر را شما ثبت کنید." : ""}</p>
          ) : (
            <ul className="stack-sm">
              {data.reviews.map((r, i) => (
                <li key={i} className="panel"><p className="b small">{r.playerName} <span className="muted">★ {formatCount(r.rating)}</span></p>{r.comment ? <p>{r.comment}</p> : null}</li>
              ))}
            </ul>
          )}

          {data.isStudent ? (
            <form className="panel stack-sm" onSubmit={(e: FormEvent) => { e.preventDefault(); void act(() => apiMutate(`coaches/${id}/reviews`, { rating: Number(rating), comment: comment.trim() || null }), "نظر شما ثبت شد."); }}>
              <p className="b small">نظر شما درباره‌ی این مربی</p>
              <div className="field"><label htmlFor="cr-rating">امتیاز</label>
                <select id="cr-rating" value={rating} onChange={(e) => setRating(e.target.value)}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{formatCount(n)} ستاره</option>)}</select>
              </div>
              <div className="field"><label htmlFor="cr-comment">توضیح</label><textarea id="cr-comment" rows={2} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} /></div>
              <button type="submit" className="btn btn-primary" disabled={busy}>ثبت نظر</button>
            </form>
          ) : null}
        </section>
      </div>

      <aside className="detail-aside stack" aria-label="رزرو و عضویت">
        <div className="panel stack-sm">
          <p className="b">{formatPrice(card.hourlyRate)} <span className="muted small">در ساعت</span></p>
          {actionError ? <Notice tone="error">{actionError}</Notice> : null}
          {data.isStudent
            ? <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => act(() => apiMutate(`coaches/${id}/enroll`, undefined, "DELETE"), "از دانش‌آموزان این مربی خارج شدید.")}>ترک مربی</button>
            : <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act(() => apiMutate(`coaches/${id}/enroll`), "شما دانش‌آموز این مربی شدید.")}>دانش‌آموز این مربی شو</button>}
          <p className="muted small">پرداخت و هماهنگی نهایی بین شما و مربی انجام می‌شود.</p>
        </div>

        <div className="panel stack-sm">
          <p className="b">ساعت‌های آزاد مربی</p>
          {data.slots.length === 0 ? <p className="muted small">فعلاً ساعت آزادی ثبت نشده است.</p> : (
            <ul className="slot-list">
              {data.slots.map((s) => (
                <li key={s.id} className="slot-chip">
                  <span>{formatDateTime(parseApiDateTime(s.startAt))}</span>
                  {data.isStudent ? <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => act(() => apiMutate(`coaches/${id}/slots/${s.id}/reserve`), "ساعت برای شما رزرو شد.")}>رزرو</button> : null}
                </li>
              ))}
            </ul>
          )}
          {!data.isStudent && data.slots.length > 0 ? <p className="muted small">برای رزرو ساعت، ابتدا دانش‌آموز مربی شوید.</p> : null}
        </div>
      </aside>
    </div>
  );
}

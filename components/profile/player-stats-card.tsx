"use client";

import useSWR from "swr";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { formatCount, formatDateTime, parseApiDateTime } from "@/lib/format";
import type { PlayerStats } from "@/lib/profile";
import "./profile.css";

export function PlayerStatsCard() {
  const { data, error, isLoading } = useSWR<PlayerStats>(proxyPath("profile/stats"), apiFetcher);

  if (isLoading) return <p className="muted">در حال دریافت آمار…</p>;
  if (error) return <Notice tone="error">{errorMessage(error)}</Notice>;
  if (!data) return null;

  const streakText = data.streak === 0 ? "—" : data.streak > 0 ? `${formatCount(data.streak)} برد پیاپی` : `${formatCount(-data.streak)} باخت پیاپی`;

  return (
    <section className="panel stack" aria-labelledby="stats-title">
      <h2 id="stats-title" className="h3">مچ‌های من</h2>
      <p className="muted small">آمار فقط از بازی‌هایی ساخته می‌شود که سازنده‌ی بازی نتیجه‌شان را ثبت کرده است.</p>

      <div className="stats-grid">
        <div className="stat"><span className="stat-value">{formatCount(data.played)}</span><span className="stat-label">بازی ثبت‌شده</span></div>
        <div className="stat"><span className="stat-value stat-win">{formatCount(data.wins)}</span><span className="stat-label">برد</span></div>
        <div className="stat"><span className="stat-value stat-loss">{formatCount(data.losses)}</span><span className="stat-label">باخت</span></div>
        <div className="stat"><span className="stat-value">{formatCount(Math.round(data.winRate))}٪</span><span className="stat-label">درصد برد</span></div>
      </div>
      <p className="small">روند اخیر: <strong>{streakText}</strong></p>

      {data.recent.length === 0 ? (
        <p className="muted">هنوز نتیجه‌ای برای شما ثبت نشده است.</p>
      ) : (
        <ul className="result-list">
          {data.recent.map((result) => (
            <li key={result.matchId} className="result-row">
              <span className={`badge ${result.won ? "badge-success" : "badge-danger"}`}>{result.won ? "برد" : "باخت"}</span>
              <span className="result-title">{result.title ?? `بازی ${formatCount(result.matchId)}`}</span>
              <span className="result-score tabular" dir="ltr">{result.score}</span>
              <span className="muted small">{formatDateTime(parseApiDateTime(result.playedAt))}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

"use client";

import Link from "next/link";
import useSWR from "swr";
import { apiFetcher } from "@/lib/fetcher";
import { statsKey, type HubStats } from "@/lib/profile-hub";
import { formatCount, formatDateTime as formatDateTimeValue, parseApiDateTime } from "@/lib/format";
const formatDateTime = (value: string) => formatDateTimeValue(parseApiDateTime(value));
import { HubError, HubSkeleton } from "./hub-sections";

export function PlayerStatsCard({ sportId = "" }: { sportId?: string }) {
  const { data, error, isLoading, mutate } = useSWR<HubStats>(statsKey(sportId), apiFetcher);
  if (isLoading) return <HubSkeleton />;
  if (error || !data) return <HubError error={error} retry={() => void mutate()} />;
  const winRate = data.played === 0 || data.winRate == null ? "—" : `${new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 }).format(data.winRate)}٪`;
  return <section className="profile-stats"><div className="hub-stats-grid"><div><strong>{formatCount(data.played)}</strong><span>بازی‌ها</span></div><div><strong>{winRate}</strong><span>درصد برد</span></div><div><strong>{formatCount(Math.abs(data.streak))}</strong><span>{data.streak < 0 ? "باخت پیاپی" : "برد پیاپی"}</span></div></div>
    <h3>نتایج اخیر</h3>{!data.recent.length ? <p className="muted">هنوز نتیجه‌ای ثبت نشده است.</p> : <div className="hub-list">{data.recent.map((result) => <Link className="hub-row-card" href={`/matches/${result.matchId}`} key={result.matchId}><strong>{result.title || `بازی ${formatCount(result.matchId)}`}</strong><span>{formatDateTime(result.playedAt)}</span><span>{result.won ? "برد" : "باخت"}</span>{result.score && <span dir="ltr">{result.score}</span>}</Link>)}</div>}
  </section>;
}

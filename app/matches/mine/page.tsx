"use client";

import Link from "next/link";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { formatMatchDate } from "@/lib/matches";

type Mine = { id: number; title: string; preferredStartAt: string | null; acceptedCount: number; capacity: number };

export default function MyMatchesPage() {
  const { data, error } = useSWR<Mine[]>(proxyPath("matches/mine"), apiFetcher);
  return (
    <div className="container stack">
      <h1 className="h2">بازی‌های من</h1>
      {error ? <Notice tone="error">{errorMessage(error)}</Notice> : null}
      {data?.length === 0 ? <p className="muted">هنوز در بازی‌ای نیستید.</p> : null}
      {data?.map((m) => (
        <Link key={m.id} className="panel" href={`/matches/${m.id}`}>
          {m.title} — {formatMatchDate(m.preferredStartAt)} — {m.acceptedCount.toLocaleString("fa-IR")} از {m.capacity.toLocaleString("fa-IR")}
        </Link>
      ))}
    </div>
  );
}

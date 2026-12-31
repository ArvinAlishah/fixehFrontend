"use client";

import useSWR from "swr";
import { Notice } from "@/components/notice";
import { OpenMatchItem } from "@/components/matches/open-match-item";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import type { OpenMatch } from "@/lib/matches";

export function MatchList() {
  const { data, error, isLoading } = useSWR<OpenMatch[]>(proxyPath("home/open-matches"), apiFetcher);

  if (isLoading) return <p className="muted">در حال بارگذاری...</p>;
  if (error) return <Notice tone="error">{errorMessage(error)}</Notice>;
  if (!data || data.length === 0) return <Notice>در حال حاضر بازی بازی برای پیوستن وجود ندارد.</Notice>;

  return (
    <ul className="stack">
      {data.map((match) => (
        <li key={match.id}>
          <OpenMatchItem match={match} />
        </li>
      ))}
    </ul>
  );
}

"use client";

import Link from "next/link";
import { use } from "react";
import useSWR from "swr";
import { MatchForm } from "@/components/matches/match-form";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, proxyPath } from "@/lib/fetcher";

export default function EditMatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const matchId = /^\d+$/.test(id) && Number(id) > 0 ? Number(id) : null;
  const { data, error, mutate } = useSWR(
    matchId ? proxyPath(`matches/${matchId}`) : null,
    apiFetcher<Parameters<typeof MatchForm>[0]["initial"]>,
  );
  return (
    <div className="container narrow stack">
      <h1 className="h2">ویرایش بازی</h1>
      {matchId === null ? (
        <Notice tone="error">
          شناسه‌ی بازی نامعتبر است. <Link href="/matches">بازگشت به مسابقات</Link>
        </Notice>
      ) : error ? (
        <Notice tone="error">
          {errorMessage(error)}{" "}
          <button type="button" className="btn btn-ghost" onClick={() => void mutate()}>
            تلاش دوباره
          </button>
        </Notice>
      ) : data ? (
        <MatchForm initial={data} />
      ) : (
        <p className="muted">در حال بارگذاری…</p>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR, { useSWRConfig } from "swr";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import type { MatchDetail } from "@/lib/matches";

// لغو (سازنده)، ترک بازی (بازیکن) و پاسخ به درخواست‌های پیوستن
export function MatchActions({ match }: { match: MatchDetail }) {
  const { data: profile } = useSWR<{ playerProfileId: number }>(proxyPath("profile"), apiFetcher);
  const { mutate } = useSWRConfig();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!profile) return null;

  const me = profile.playerProfileId;
  const isCreator = match.creatorPlayerProfileId === me;
  // ۱ = در انتظار، ۲ = تأییدشده، ۴ = لیست انتظار
  const isIn = match.participants.some((p) => p.playerProfileId === me && [1, 2, 4].includes(p.status));
  const pending = isCreator ? match.participants.filter((p) => p.status === 1) : [];

  async function act(path: string, body?: unknown) {
    setBusy(true);
    setError(null);
    try {
      await apiMutate(`matches/${match.id}/${path}`, body);
      await mutate(proxyPath(`matches/${match.id}`));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack-sm">
      {pending.map((p) => (
        <div key={p.id} className="row">
          <span>{p.name}</span>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => act(`participants/${p.id}/respond`, { accept: true })}>پذیرش</button>
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => act(`participants/${p.id}/respond`, { accept: false })}>رد</button>
        </div>
      ))}
      {error ? <Notice tone="error">{error}</Notice> : null}
      {isCreator ? (
        <>
          <Link className="btn btn-ghost" href={`/matches/${match.id}/edit`}>ویرایش بازی</Link>
          {!match.clubId ? (
            <Link
              className="btn btn-primary match-choose-court-action"
              href={`${match.clubId ? `/clubs/${match.clubId}` : "/clubs"}?matchId=${match.id}`}
              onClick={() => window.sessionStorage.setItem("fixeh:matchId", String(match.id))}
            >
              انتخاب زمین و ادامه ساخت بازی
            </Link>
          ) : (
            <p className="small muted">باشگاه برای این بازی انتخاب شده است؛ وضعیت رزرو و سهم‌ها را از همین صفحه پیگیری کن.</p>
          )}
        </>
      ) : null}
      {isCreator ? (
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => window.confirm("این بازی لغو شود؟") && act("cancel")}>لغو بازی</button>
      ) : isIn ? (
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => window.confirm("از این بازی خارج می‌شوید؟") && act("leave")}>ترک بازی</button>
      ) : null}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import { ApiError, errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { formatPrice } from "@/lib/format";
import { formatMatchDate, type MatchDetail } from "@/lib/matches";
import { INVITE_JOIN_ERRORS, JOIN_STATUS_LABELS, type InviteJoinResult } from "@/lib/match-social";

type JoinState =
  | { phase: "joining" }
  | { phase: "error"; message: string }
  | { phase: "joined"; result: InviteJoinResult };

// ورود به مچ با لینک دعوت: تلاش یک‌باره برای پیوستن و بعد نمایش خلاصه‌ی بازی
export function JoinByInvite({ token }: { token: string }) {
  const [state, setState] = useState<JoinState>({ phase: "joining" });
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    apiMutate<InviteJoinResult>("matches/invites/join", { token })
      .then((result) => setState({ phase: "joined", result }))
      .catch((err: unknown) => {
        // 401: کاربر وارد نشده؛ apiMutate خودش به صفحه‌ی ورود هدایت می‌کند
        if (err instanceof ApiError && err.status === 401) {
          setState({ phase: "error", message: "برای پیوستن به بازی ابتدا وارد حساب خود شوید…" });
          return;
        }
        const code = err instanceof ApiError ? err.code : undefined;
        setState({
          phase: "error",
          message: (code && INVITE_JOIN_ERRORS[code]) || errorMessage(err),
        });
      });
  }, [token]);

  const joinedMatchId = state.phase === "joined" ? state.result.matchId : null;
  const { data: match } = useSWR<MatchDetail>(
    joinedMatchId === null ? null : proxyPath(`matches/${joinedMatchId}`),
    apiFetcher,
  );

  if (state.phase === "joining") {
    return <p className="muted" role="status">در حال بررسی دعوت‌نامه…</p>;
  }

  if (state.phase === "error") {
    return (
      <div className="stack">
        <Notice tone="error">{state.message}</Notice>
        <Link href="/matches" className="btn btn-ghost">بازگشت به بازی‌های باز</Link>
      </div>
    );
  }

  const statusLabel = JOIN_STATUS_LABELS[state.result.status] ?? "وضعیت نامشخص";

  return (
    <div className="stack">
      <Notice tone={state.result.status === 2 ? "success" : "info"}>{statusLabel}</Notice>

      {match ? (
        <section className="panel stack-sm" aria-labelledby="joined-match-heading">
          <p className="eyebrow">بازی دعوت‌شده</p>
          <h2 id="joined-match-heading" className="h3">{match.title}</h2>
          <p className="meta-row">
            <span>{formatMatchDate(match.preferredStartAt)}</span>
            <span className="price">{formatPrice(match.totalCost)} کل هزینه</span>
          </p>
          {match.description ? <p className="lead">{match.description}</p> : null}
        </section>
      ) : (
        <p className="muted" role="status">در حال دریافت اطلاعات بازی…</p>
      )}

      <div className="row">
        <Link href={`/matches/${state.result.matchId}`} className="btn btn-primary">
          مشاهده‌ی صفحه‌ی بازی
        </Link>
        <Link href="/matches" className="btn btn-ghost">بازی‌های باز</Link>
      </div>
    </div>
  );
}

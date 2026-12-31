"use client";

import useSWR from "swr";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { formatCount, formatPrice, resolveMediaUrl } from "@/lib/format";
import { formatMatchDate, type MatchDetail } from "@/lib/matches";
import { COST_SPLIT_LABELS } from "@/lib/match-social";
import { MatchActions } from "@/components/matches/match-actions";
import { MatchPageLink } from "@/components/matches/match-page-link";
import { JoinMatchButton } from "@/components/matches/join-match-button";
import { AddFriendButton } from "@/components/friends/add-friend-button";
import { MatchResultPanel } from "@/components/matches/match-result-panel";
import { MatchInvitesPanel } from "@/components/matches/match-invites-panel";
import { MatchSharesPanel } from "@/components/matches/match-shares-panel";
import { MatchRatingPanel } from "@/components/matches/match-rating-panel";
import "@/components/profile/profile.css";

type MatchDetailViewProps = { matchId: number };

export function MatchDetailView({ matchId }: MatchDetailViewProps) {
  const { data, error, isLoading } = useSWR<MatchDetail>(proxyPath(`matches/${matchId}`), apiFetcher);

  if (isLoading) return <p className="muted">در حال بارگذاری...</p>;
  if (error) return <Notice tone="error">{errorMessage(error)}</Notice>;
  if (!data) return null;

  // درخواست‌های در انتظار و افراد خارج‌شده بازیکن حساب نمی‌شوند (۲ = تأییدشده)
  const players = data.participants.filter((p) => p.status === 2);
  const openSeats = Math.max(0, Math.min(data.maxPlayers, 1 + data.requiredPlayersCount) - players.length);

  return (
    <div className="detail-layout match-detail-layout">
      <div className="detail-main stack">
        <header className="stack-sm">
          <p className="eyebrow">بازی باز</p>
          <h1>{data.title}</h1>
          <p className="meta-row">
            <span>{formatMatchDate(data.preferredStartAt)}</span>
            <span className="price">{formatPrice(data.totalCost)} کل هزینه</span>
            <span>{COST_SPLIT_LABELS[data.costSplitType ?? 1]}</span>
            <span>{data.visibility === 2 ? "بازی خصوصی" : "بازی عمومی"}</span>
          </p>
        </header>

        {data.description ? <p className="lead">{data.description}</p> : null}
        <MatchPageLink matchId={data.id} isPublic={data.visibility !== 2} />

        <section className="stack-sm" aria-labelledby="participants-heading">
          <h2 id="participants-heading" className="h3">
            بازیکنان ({formatCount(players.length)} از {formatCount(data.maxPlayers)})
          </h2>
          {players.length === 0 ? (
            <p className="muted">هنوز بازیکنی ثبت نشده است.</p>
          ) : (
            <ul className="stack-sm">
              {players.map((participant) => {
                const avatarUrl = resolveMediaUrl(participant.avatarUrl);
                return (
                  <li key={participant.id} className="row">
                    <span aria-hidden="true">{avatarUrl ? <img src={avatarUrl} alt="" width={32} height={32} /> : participant.name.charAt(0)}</span>
                    <a href={`/players/${participant.playerProfileId}`}>{participant.name}</a>
                    <AddFriendButton playerProfileId={participant.playerProfileId} />
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <MatchInvitesPanel matchId={data.id} />

        {data.costSplitType === 3 ? (
          <section className="panel stack-sm" aria-label="هزینه بازی">
            <h2 className="h3">هزینه بازی</h2>
            <p className="muted small">پرداخت کامل با سازنده است؛ بازیکنان برای پیوستن سهمی پرداخت نمی‌کنند.</p>
          </section>
        ) : <MatchSharesPanel matchId={data.id} />}

        <MatchResultPanel matchId={data.id} />

        <MatchRatingPanel matchId={data.id} />
      </div>

      <aside className="detail-aside" aria-label="پیوستن">
        <div className="panel stack">
          <p className="small">
            {openSeats > 0 ? `${formatCount(openSeats)} جای خالی باقی مانده است.` : "ظرفیت این بازی تکمیل شده است."}
          </p>
          {openSeats > 0 ? <JoinMatchButton matchId={data.id} /> : null}
          <MatchActions match={data} />
        </div>
      </aside>
    </div>
  );
}

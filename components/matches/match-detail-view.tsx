"use client";

import useSWR from "swr";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { formatCount, formatPrice, resolveMediaUrl } from "@/lib/format";
import { formatMatchDate, type MatchDetail } from "@/lib/matches";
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

  const openSeats = Math.max(0, data.maxPlayers - data.participants.length);

  return (
    <div className="detail-layout">
      <div className="detail-main stack">
        <header className="stack-sm">
          <p className="eyebrow">بازی باز</p>
          <h1>{data.title}</h1>
          <p className="meta-row">
            <span>{formatMatchDate(data.preferredStartAt)}</span>
            <span className="price">{formatPrice(data.totalCost)} کل هزینه</span>
          </p>
        </header>

        {data.description ? <p className="lead">{data.description}</p> : null}

        <section className="stack-sm" aria-labelledby="participants-heading">
          <h2 id="participants-heading" className="h3">
            بازیکنان ({formatCount(data.participants.length)} از {formatCount(data.maxPlayers)})
          </h2>
          {data.participants.length === 0 ? (
            <p className="muted">هنوز بازیکنی ثبت نشده است.</p>
          ) : (
            <ul className="stack-sm">
              {data.participants.map((participant) => {
                const avatarUrl = resolveMediaUrl(participant.avatarUrl);
                return (
                  <li key={participant.id} className="row">
                    <span aria-hidden="true">{avatarUrl ? <img src={avatarUrl} alt="" width={32} height={32} /> : participant.name.charAt(0)}</span>
                    <span>{participant.name}</span>
                    <AddFriendButton playerProfileId={participant.playerProfileId} />
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <MatchInvitesPanel matchId={data.id} />

        <MatchSharesPanel matchId={data.id} />

        <MatchResultPanel matchId={data.id} />

        <MatchRatingPanel matchId={data.id} />
      </div>

      <aside className="detail-aside" aria-label="پیوستن">
        <div className="panel stack">
          <p className="small">
            {openSeats > 0 ? `${formatCount(openSeats)} جای خالی باقی مانده است.` : "ظرفیت این بازی تکمیل شده است."}
          </p>
          {openSeats > 0 ? <JoinMatchButton matchId={data.id} /> : null}
        </div>
      </aside>
    </div>
  );
}

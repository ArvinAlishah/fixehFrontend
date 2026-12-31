"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import { MatchStatusBadge, TeamStatusBadge, TournamentStatusBadge } from "@/components/tournaments/tournament-badges";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { errorMessage } from "@/lib/errors";
import { formatCount, formatDateTime, formatPrice, formatRating, parseApiDateTime, resolveMediaUrl } from "@/lib/format";
import {
  GENDER_LABELS,
  SKILL_LABELS,
  TournamentStatus,
  TournamentTeamStatus,
  useTournamentDetail,
  type TournamentMatch,
  type TournamentTeam,
} from "@/lib/tournaments";
import type { Profile } from "@/lib/profile";
import "@/components/tournaments/tournaments.css";

type Friend = { playerProfileId: number; name: string; avatarUrl: string | null; skillLevel: number | null };

type TournamentDetailViewProps = {
  tournamentId: number;
  isSignedIn: boolean;
};

function PlayerLine({
  player,
  label,
}: {
  player: { playerProfileId: number; name: string; avatarUrl: string | null; ratingAverage: number };
  label?: string;
}) {
  const avatarUrl = resolveMediaUrl(player.avatarUrl);
  return (
    <span className="tournament-team-line">
      <span className="tournament-avatar" aria-hidden="true">
        {avatarUrl ? <img src={avatarUrl} alt="" /> : player.name.charAt(0)}
      </span>
      <span>{player.name}</span>
      {label ? <span className="muted small">{label}</span> : null}
      <span className="muted small">★ {formatRating(player.ratingAverage)}</span>
    </span>
  );
}

function TeamCard({ team }: { team: TournamentTeam }) {
  return (
    <li className="tournament-team-card">
      <p className="row between" style={{ margin: 0 }}>
        <strong>{team.name}</strong>
        <TeamStatusBadge status={team.status} />
      </p>
      <p className="tournament-team-players">
        <PlayerLine player={team.player1} />
        <PlayerLine player={team.player2} />
      </p>
      <p className="meta-row" style={{ margin: 0 }}>
        {team.seed !== null ? <span className="chip">سید {formatCount(team.seed)}</span> : null}
        {team.finalPlacement !== null ? <span className="chip">مقام {formatCount(team.finalPlacement)}</span> : null}
      </p>
    </li>
  );
}

function MatchRow({ match }: { match: TournamentMatch }) {
  const winner = match.winnerTeamId;
  return (
    <li className="tournament-match">
      <div className="tournament-match-teams">
        <span className="tournament-team-line" data-winner={winner !== null && winner === match.team1Id} data-loser={winner !== null && winner !== match.team1Id}>
          {match.team1Id === null ? (
            <span className="muted">تیم هنوز مشخص نیست</span>
          ) : (
            <>
              {match.team1Name}
              <span className="muted small">({formatCount(match.team1Sets)} ست)</span>
            </>
          )}
        </span>
        <MatchStatusBadge status={match.status} />
        <span className="tournament-team-line" data-winner={winner !== null && winner === match.team2Id} data-loser={winner !== null && winner !== match.team2Id}>
          {match.team2Id === null ? (
            <span className="muted">تیم هنوز مشخص نیست</span>
          ) : (
            <>
              {match.team2Name}
              <span className="muted small">({formatCount(match.team2Sets)} ست)</span>
            </>
          )}
        </span>
      </div>
      {match.sets.length > 0 ? (
        <p className="tournament-match-sets" style={{ margin: 0 }} aria-label="نتایج ست‌ها">
          {match.sets.map((set, index) => (
            <span key={index} className="tournament-set" dir="ltr">
              {set.team1}-{set.team2}
            </span>
          ))}
        </p>
      ) : null}
      {match.scheduledStart ? (
        <p className="meta-row muted small" style={{ margin: 0 }}>
          <span>{formatDateTime(parseApiDateTime(match.scheduledStart))}</span>
          {match.courtName ? <span>زمین {match.courtName}</span> : null}
        </p>
      ) : null}
    </li>
  );
}

// فرم ثبت‌نام تیم: هم‌تیمی از بین دوستان انتخاب می‌شود و ورودیه از کیف پول ثبت‌کننده کسر می‌شود
function RegisterForm({
  tournamentId,
  entryFee,
  onRegistered,
}: {
  tournamentId: number;
  entryFee: number;
  onRegistered: () => Promise<unknown>;
}) {
  const { data: friends, error: friendsError, isLoading: isFriendsLoading } = useSWR<Friend[]>(
    proxyPath("friends"),
    apiFetcher,
  );
  const [partnerId, setPartnerId] = useState("");
  const [teamName, setTeamName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const partnerPlayerProfileId = Number(partnerId);
    if (!partnerPlayerProfileId) {
      setFeedback({ tone: "error", text: "هم‌تیمی خود را انتخاب کنید." });
      return;
    }
    setIsSubmitting(true);
    setFeedback(null);
    try {
      const payload: { partnerPlayerProfileId: number; teamName?: string } = { partnerPlayerProfileId };
      if (teamName.trim()) payload.teamName = teamName.trim();
      await apiMutate<number>(`tournaments/${tournamentId}/teams`, payload);
      await onRegistered();
      setFeedback({ tone: "success", text: "ثبت‌نام انجام شد و دعوت برای هم‌تیمی ارسال شد." });
    } catch (error) {
      setFeedback({ tone: "error", text: errorMessage(error) });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="tournament-register-form" onSubmit={handleSubmit}>
      <p className="small muted">
        {entryFee === 0 ? "ورودی این تورنمنت رایگان است." : `ثبت‌نام با پرداخت ${formatPrice(entryFee)} ورودیه از کیف پول شما انجام می‌شود.`}
      </p>
      {friendsError ? <Notice tone="error">{errorMessage(friendsError)}</Notice> : null}
      {isFriendsLoading ? <p className="muted small" role="status">در حال دریافت فهرست دوستان…</p> : null}
      {friends && friends.length === 0 ? (
        <Notice>
          برای ثبت‌نام تیم دو نفره باید یک هم‌تیمی داشته باشید. از صفحه‌ی{" "}
          <Link href="/friends">دوستان</Link> یا پروفایل بازیکنان، درخواست دوستی بفرستید.
        </Notice>
      ) : null}
      {friends && friends.length > 0 ? (
        <div className="field">
          <label htmlFor="tournament-partner">هم‌تیمی</label>
          <select
            id="tournament-partner"
            required
            value={partnerId}
            onChange={(event) => setPartnerId(event.target.value)}
          >
            <option value="">انتخاب هم‌تیمی</option>
            {friends.map((friend) => (
              <option key={friend.playerProfileId} value={friend.playerProfileId}>
                {friend.name}
                {friend.skillLevel !== null && SKILL_LABELS[friend.skillLevel] ? ` — ${SKILL_LABELS[friend.skillLevel]}` : ""}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      <div className="field">
        <label htmlFor="tournament-team-name">نام تیم (اختیاری)</label>
        <input
          id="tournament-team-name"
          type="text"
          maxLength={100}
          value={teamName}
          placeholder="مثلاً شاهین‌ها"
          onChange={(event) => setTeamName(event.target.value)}
        />
      </div>
      {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}
      <button type="submit" className="btn btn-primary" disabled={isSubmitting || !friends || friends.length === 0}>
        {isSubmitting ? "در حال ثبت‌نام…" : "ثبت‌نام تیم"}
      </button>
    </form>
  );
}

function MyTeamCard({
  tournamentId,
  team,
  isPartner,
  canWithdraw,
  onChanged,
}: {
  tournamentId: number;
  team: TournamentTeam;
  isPartner: boolean;
  canWithdraw: boolean;
  onChanged: () => Promise<unknown>;
}) {
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function run(action: () => Promise<unknown>, successText: string) {
    setIsBusy(true);
    setFeedback(null);
    try {
      await action();
      await onChanged();
      setFeedback({ tone: "success", text: successText });
    } catch (error) {
      setFeedback({ tone: "error", text: errorMessage(error) });
    } finally {
      setIsBusy(false);
    }
  }

  const respond = (accept: boolean) =>
    run(
      () => apiMutate(`tournaments/${tournamentId}/teams/${team.id}/respond`, { accept }),
      accept ? "دعوت پذیرفته شد؛ تیم شما کامل شد." : "دعوت رد شد و ورودیه به ثبت‌کننده برگشت.",
    );

  const withdraw = () => {
    if (!window.confirm("از این تورنمنت انصراف می‌دهید؟ تا پیش از مهلت ثبت‌نام، ورودیه کامل برمی‌گردد.")) return;
    return run(
      () => apiMutate(`tournaments/${tournamentId}/teams/${team.id}`, undefined, "DELETE"),
      "انصراف شما ثبت شد.",
    );
  };

  return (
    <div className="stack-sm">
      <p className="meta-row" style={{ margin: 0 }}>
        <strong>{team.name}</strong>
        <TeamStatusBadge status={team.status} />
      </p>
      <ul className="tournament-team-players">
        <li><PlayerLine player={team.player1} /></li>
        <li><PlayerLine player={team.player2} /></li>
      </ul>
      {team.status === TournamentTeamStatus.PendingPartner && isPartner ? (
        <div className="row">
          <button type="button" className="btn btn-primary" onClick={() => respond(true)} disabled={isBusy}>
            پذیرش دعوت
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => respond(false)} disabled={isBusy}>
            رد دعوت
          </button>
        </div>
      ) : null}
      {team.status === TournamentTeamStatus.PendingPartner && !isPartner ? (
        <p className="small muted">در انتظار تأیید هم‌تیمی هستید؛ پس از پذیرش او، تیم شما کامل می‌شود.</p>
      ) : null}
      {feedback ? <Notice tone={feedback.tone}>{feedback.text}</Notice> : null}
      {canWithdraw ? (
        <button type="button" className="btn btn-danger" onClick={withdraw} disabled={isBusy}>
          انصراف از تورنمنت
        </button>
      ) : null}
    </div>
  );
}

export function TournamentDetailView({ tournamentId, isSignedIn }: TournamentDetailViewProps) {
  const { data, error, isLoading, mutate } = useTournamentDetail(tournamentId);

  // پروفایل برای تشخیص اینکه کاربر کدام بازیکن تیم است (دعوت‌شده یا ثبت‌کننده)
  const { data: profile } = useSWR<Profile>(isSignedIn ? proxyPath("profile") : null, apiFetcher);
  const refreshDetail = () => mutate();

  if (isLoading) return <p className="muted" role="status">در حال دریافت اطلاعات…</p>;
  if (error) return <Notice tone="error">{errorMessage(error)}</Notice>;
  if (!data) return null;

  const { card, description, cancelReason, myTeamId, canManage, teams, matches, standings } = data;
  const bannerUrl = resolveMediaUrl(card.bannerUrl);
  const myTeam = myTeamId !== null ? teams.find((team) => team.id === myTeamId) ?? null : null;
  const isPartner =
    myTeam !== null && profile !== undefined && myTeam.player2.playerProfileId === profile.playerProfileId;
  const registrationOpen = card.status === TournamentStatus.RegistrationOpen;
  const isFull = card.teamsCount >= card.maxTeams;
  const canWithdraw =
    myTeam !== null &&
    myTeam.status !== TournamentTeamStatus.Withdrawn &&
    myTeam.status !== TournamentTeamStatus.Rejected &&
    (card.status === TournamentStatus.RegistrationOpen || card.status === TournamentStatus.RegistrationClosed);

  // بازی‌ها به تفکیک دور مرتب‌شده از سمت سرور هستند
  const rounds = new Map<number, TournamentMatch[]>();
  for (const match of matches) {
    const list = rounds.get(match.round) ?? [];
    list.push(match);
    rounds.set(match.round, list);
  }
  const maxRound = matches.length > 0 ? Math.max(...matches.map((match) => match.round)) : 0;
  const roundLabel = (round: number) => {
    if (card.format === 1 && round === maxRound && (rounds.get(round)?.length ?? 0) === 1) return "فینال";
    return `دور ${formatCount(round)}`;
  };

  return (
    <div className="detail-layout">
      <div className="detail-main stack">
        <section className="tournament-hero">
          {bannerUrl ? (
            <img src={bannerUrl} alt={`بنر ${card.title}`} className="tournament-hero-banner" />
          ) : null}
          <div className="tournament-hero-body">
            <div className="stack-sm">
              <p className="eyebrow" style={{ margin: 0 }}>{card.cityName} · {card.clubName}</p>
              <h1 className="h2" style={{ margin: 0 }}>{card.title}</h1>
              <p className="meta-row" style={{ margin: 0 }}>
                <TournamentStatusBadge status={card.status} />
                <span className="muted">
                  {formatDateTime(parseApiDateTime(card.startDate))} تا {formatDateTime(parseApiDateTime(card.endDate))}
                </span>
              </p>
            </div>
            {canManage ? (
              <Link className="btn btn-ghost" href="/panel/tournaments">مدیریت این تورنمنت</Link>
            ) : null}
          </div>
        </section>

        {card.status === TournamentStatus.Cancelled ? (
          <Notice tone="error">
            این تورنمنت لغو شده است.{cancelReason ? ` دلیل: ${cancelReason}` : ""}
          </Notice>
        ) : null}

        {description ? <p className="lead">{description}</p> : null}

        <section className="stack-sm" aria-labelledby="tournament-matches-heading">
          <h2 id="tournament-matches-heading" className="h3">جدول بازی‌ها</h2>
          {matches.length === 0 ? (
            <p className="muted">هنوز بازی‌ای ساخته نشده است. جدول پس از شروع تورنمنت اعلام می‌شود.</p>
          ) : (
            [...rounds.entries()].map(([round, roundMatches]) => (
              <div key={round} className="tournament-round">
                <h3 className="tournament-round-head">{roundLabel(round)}</h3>
                <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                  {roundMatches.map((match) => (
                    <MatchRow key={match.id} match={match} />
                  ))}
                </ul>
              </div>
            ))
          )}
        </section>

        {standings.length > 0 ? (
          <section className="stack-sm" aria-labelledby="tournament-standings-heading">
            <h2 id="tournament-standings-heading" className="h3">جدول رده‌بندی</h2>
            <div className="tournament-standings-wrap">
              <table className="tournament-standings">
                <thead>
                  <tr>
                    <th scope="col">#</th>
                    <th scope="col">تیم</th>
                    <th scope="col">بازی</th>
                    <th scope="col">برد</th>
                    <th scope="col">باخت</th>
                    <th scope="col">اختلاف ست</th>
                    <th scope="col">اختلاف گیم</th>
                    <th scope="col">امتیاز</th>
                  </tr>
                </thead>
                <tbody>
                  {standings.map((row, index) => (
                    <tr key={row.teamId} data-rank={index + 1}>
                      <td>{formatCount(index + 1)}</td>
                      <td>{row.teamName}</td>
                      <td>{formatCount(row.played)}</td>
                      <td>{formatCount(row.wins)}</td>
                      <td>{formatCount(row.losses)}</td>
                      <td dir="ltr">{formatCount(row.setsFor)}-{formatCount(row.setsAgainst)}</td>
                      <td dir="ltr">{formatCount(row.gamesFor)}-{formatCount(row.gamesAgainst)}</td>
                      <td><strong>{formatCount(row.points)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        <section className="stack-sm" aria-labelledby="tournament-teams-heading">
          <h2 id="tournament-teams-heading" className="h3">
            تیم‌ها ({formatCount(card.teamsCount)} از {formatCount(card.maxTeams)})
          </h2>
          {teams.length === 0 ? (
            <p className="muted">هنوز تیمی ثبت‌نام نکرده است.</p>
          ) : (
            <ul className="tournament-teams-list">
              {teams.map((team) => (
                <TeamCard key={team.id} team={team} />
              ))}
            </ul>
          )}
        </section>
      </div>

      <aside className="detail-aside stack" aria-label="اطلاعات و ثبت‌نام">
        <div className="panel stack-sm">
          <h2 className="h4">شرایط تورنمنت</h2>
          <dl className="facts">
            <dt>قالب</dt>
            <dd>{card.format === 1 ? "حذفی" : "لیگی (همه با همه)"}</dd>
            <dt>مهلت ثبت‌نام</dt>
            <dd>{formatDateTime(parseApiDateTime(card.registrationDeadline))}</dd>
            <dt>ورودیه هر تیم</dt>
            <dd className="price">{card.entryFee === 0 ? "رایگان" : formatPrice(card.entryFee)}</dd>
            {card.prizeDescription ? (
              <>
                <dt>جوایز</dt>
                <dd>{card.prizeDescription}</dd>
              </>
            ) : null}
            {card.requiredGender !== null ? (
              <>
                <dt>جنسیت</dt>
                <dd>{GENDER_LABELS[card.requiredGender] ?? "—"}</dd>
              </>
            ) : null}
            {card.minSkillLevel !== null || card.maxSkillLevel !== null ? (
              <>
                <dt>سطح مهارت</dt>
                <dd>
                  {card.minSkillLevel !== null ? SKILL_LABELS[card.minSkillLevel] ?? "—" : "از هر سطحی"}
                  {" تا "}
                  {card.maxSkillLevel !== null ? SKILL_LABELS[card.maxSkillLevel] ?? "—" : "بدون سقف"}
                </dd>
              </>
            ) : null}
          </dl>
        </div>

        <div className="panel stack-sm" aria-labelledby="tournament-register-heading">
          <h2 id="tournament-register-heading" className="h4">ثبت‌نام</h2>

          {!isSignedIn ? (
            <div className="stack-sm">
              <p className="small muted">برای ثبت‌نام در این تورنمنت ابتدا وارد حساب خود شوید.</p>
              <Link className="btn btn-primary btn-block" href={`/login?next=/tournaments/${tournamentId}`}>
                ورود و ثبت‌نام
              </Link>
            </div>
          ) : myTeam !== null ? (
            <MyTeamCard
              tournamentId={tournamentId}
              team={myTeam}
              isPartner={isPartner}
              canWithdraw={canWithdraw}
              onChanged={refreshDetail}
            />
          ) : registrationOpen ? (
            isFull ? (
              <p className="small muted">ظرفیت این تورنمنت تکمیل شده است.</p>
            ) : (
              <RegisterForm tournamentId={tournamentId} entryFee={card.entryFee} onRegistered={refreshDetail} />
            )
          ) : (
            <p className="small muted">
              {card.status === TournamentStatus.RegistrationClosed
                ? "مهلت ثبت‌نام این تورنمنت تمام شده است."
                : card.status === TournamentStatus.InProgress
                  ? "این تورنمنت در حال برگزاری است."
                  : card.status === TournamentStatus.Completed
                    ? "این تورنمنت پایان یافته است."
                    : "ثبت‌نام در این تورنمنت ممکن نیست."}
            </p>
          )}
        </div>
      </aside>
    </div>
  );
}

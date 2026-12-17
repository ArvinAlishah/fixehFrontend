"use client";

import { useState } from "react";
import useSWR, { mutate } from "swr";
import { Notice } from "@/components/notice";
import { ApiError, errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { formatDateTime, parseApiDateTime, resolveMediaUrl } from "@/lib/format";
import { RATING_ERRORS, RATING_TAGS, type MatchRatingState, type RatablePlayer } from "@/lib/match-social";

// امتیازدهی به هم‌بازی‌ها بعد از شروع بازی (تا ۷ روز پس از پایان)
// اگر کاربر شرکت‌کننده این بازی نباشد، پنل نمایش داده نمی‌شود

function errorText(error: unknown): string {
  const code = error instanceof ApiError ? error.code : undefined;
  return (code && RATING_ERRORS[code]) || errorMessage(error);
}

function Stars({ value }: { value: number }) {
  return (
    <span aria-hidden="true" style={{ color: "var(--star)", letterSpacing: 2 }}>
      {"★".repeat(value)}
      <span style={{ opacity: 0.3 }}>{"★".repeat(Math.max(0, 5 - value))}</span>
    </span>
  );
}

function Avatar({ player }: { player: RatablePlayer }) {
  const src = resolveMediaUrl(player.avatarUrl);
  return (
    <span aria-hidden="true" style={{ width: 32, height: 32, display: "inline-flex", alignItems: "center", justifyContent: "center", borderRadius: "50%", background: "var(--surface-muted)", fontWeight: 700, flexShrink: 0, overflow: "hidden" }}>
      {src ? <img src={src} alt="" width={32} height={32} /> : player.name.charAt(0)}
    </span>
  );
}

function PlayerRatingForm({ matchId, player, onDone }: { matchId: number; player: RatablePlayer; onDone: () => void }) {
  const [score, setScore] = useState(player.myScore ?? 0);
  const [tags, setTags] = useState(player.myTags ?? 0);
  const [comment, setComment] = useState(player.myComment ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function toggleTag(value: number) {
    setTags((current) => (current & value) === value ? current & ~value : current | value);
  }

  async function submit() {
    if (score < 1) {
      setMessage("ابتدا امتیاز ۱ تا ۵ ستاره انتخاب کنید.");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await apiMutate(`matches/${matchId}/ratings`, {
        ratedPlayerProfileId: player.playerProfileId,
        score,
        tags,
        comment: comment.trim() === "" ? null : comment.trim(),
      });
      await mutate(proxyPath(`matches/${matchId}/ratings`));
      onDone();
    } catch (err) {
      setMessage(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  const tagNames = RATING_TAGS.filter((tag) => (tags & tag.value) === tag.value).map((tag) => tag.label);

  return (
    <div className="stack-sm" style={{ padding: 12, borderRadius: 16, background: "var(--surface-muted)" }}>
      <div className="row">
        <Avatar player={player} />
        <span className="grow b">{player.name}</span>
        <span className="row" role="radiogroup" aria-label={`امتیاز ${player.name}`}>
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={score === value}
              aria-label={`${value} ستاره`}
              onClick={() => setScore(value)}
              style={{
                border: 0,
                background: "transparent",
                cursor: "pointer",
                fontSize: "1.35rem",
                lineHeight: 1,
                padding: "2px 4px",
                color: value <= score ? "#f59e0b" : "var(--muted)",
              }}
            >
              ★
            </button>
          ))}
        </span>
      </div>

      <div className="row">
        {RATING_TAGS.map((tag) => (
          <label key={tag.value} className="small" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <input
              type="checkbox"
              checked={(tags & tag.value) === tag.value}
              onChange={() => toggleTag(tag.value)}
            />
            {tag.label}
          </label>
        ))}
      </div>

      <div className="field">
        <label htmlFor={`comment-${player.playerProfileId}`}>یادداشت (اختیاری، حداکثر ۱۰۰۰ نویسه)</label>
        <textarea
          id={`comment-${player.playerProfileId}`}
          rows={2}
          maxLength={1000}
          value={comment}
          onChange={(event) => setComment(event.target.value)}
        />
      </div>

      {message ? <Notice tone="error">{message}</Notice> : null}

      <div className="row">
        <button type="button" className="btn btn-primary" onClick={submit} disabled={busy}>
          {busy ? "در حال ثبت…" : "ثبت امتیاز"}
        </button>
        {tagNames.length > 0 ? <span className="muted small">{tagNames.join("، ")}</span> : null}
      </div>
    </div>
  );
}

export function MatchRatingPanel({ matchId }: { matchId: number }) {
  const key = proxyPath(`matches/${matchId}/ratings`);
  const { data, error } = useSWR<MatchRatingState>(key, apiFetcher, { shouldRetryOnError: false });

  const [justSubmitted, setJustSubmitted] = useState(false);

  if (error || !data) return null;
  // کاربرانی که در بازی نبوده‌اند این بخش را نمی‌بینند
  if (!data.canRate && data.players.every((p) => p.myScore === null && p.myTags === null && p.myComment === null)) return null;

  const ratedCount = data.players.filter((p) => p.myScore !== null).length;

  return (
    <section className="panel stack-sm" aria-labelledby="ratings-heading">
      <h2 id="ratings-heading" className="h3">امتیازدهی به هم‌بازی‌ها</h2>

      {data.canRate ? (
        <p className="muted small">
          به هم‌بازی‌هایتان امتیاز بدهید{data.closesAt ? ` (تا ${formatDateTime(parseApiDateTime(data.closesAt))})` : ""}.
          تا پایان مهلت می‌توانید امتیازها را ویرایش کنید.
        </p>
      ) : data.reason ? (
        <Notice tone="info">{data.reason}</Notice>
      ) : null}

      {justSubmitted ? <Notice tone="success">ثبت شد.</Notice> : null}

      <div className="stack">
        {data.players.map((player) => (
          <div key={player.playerProfileId} className="stack-sm">
            {player.myScore !== null && !data.canRate ? (
              <div className="row" style={{ padding: 12, borderRadius: 16, background: "var(--surface-muted)" }}>
                <Avatar player={player} />
                <span className="grow">{player.name}</span>
                <Stars value={player.myScore} />
                <span className="muted small">امتیاز داده‌ای</span>
              </div>
            ) : data.canRate ? (
              <>
                {player.myScore !== null ? (
                  <p className="muted small" style={{ margin: 0 }}>
                    {player.name} — <Stars value={player.myScore} /> (امتیاز داده‌ای؛ می‌توانید ویرایش کنید)
                  </p>
                ) : null}
                <PlayerRatingForm
                  matchId={matchId}
                  player={player}
                  onDone={() => setJustSubmitted(true)}
                />
              </>
            ) : null}
          </div>
        ))}
        {data.players.length === 0 ? <p className="muted small">هم‌بازی‌ای برای امتیازدهی وجود ندارد.</p> : null}
      </div>

      {ratedCount > 0 ? (
        <p className="muted small">به {ratedCount} هم‌بازی امتیاز داده‌اید.</p>
      ) : null}
    </section>
  );
}

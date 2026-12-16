"use client";

import { useState, type FormEvent } from "react";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { formatCount } from "@/lib/format";
import type { Profile } from "@/lib/profile";
import {
  type FriendOption,
  type InviteCreateResult,
  type MatchSocialDetail,
} from "@/lib/match-social";

// پنل دعوت‌نامه برای سازنده‌ی مچ: لینک عمومی یا دعوت مستقیم یک دوست
// سرور فهرست دعوت‌های قبلی را نمی‌دهد (GET ندارد)؛ توکن خام فقط یک‌بار و هنگام ساخت برگردانده می‌شود

const EXPIRY_OPTIONS: { days: number; label: string }[] = [
  { days: 0, label: "بدون محدودیت زمانی" },
  { days: 1, label: "۱ روز" },
  { days: 3, label: "۳ روز" },
  { days: 7, label: "۱ هفته" },
];

export function MatchInvitesPanel({ matchId }: { matchId: number }) {
  const matchKey = proxyPath(`matches/${matchId}`);
  const { data: match, error: matchError } = useSWR<MatchSocialDetail>(matchKey, apiFetcher);
  const { data: profile } = useSWR<Profile>(proxyPath("profile"), apiFetcher);
  const { data: friends } = useSWR<FriendOption[]>(proxyPath("friends"), apiFetcher);

  const [friendId, setFriendId] = useState("");
  const [expiryDays, setExpiryDays] = useState(0);
  const [maxUsesInput, setMaxUsesInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [invite, setInvite] = useState<InviteCreateResult | null>(null);
  const [copied, setCopied] = useState(false);

  if (matchError) return null;
  if (!match || !profile) return null;

  // فقط سازنده دعوت‌نامه می‌سازد؛ برای بقیه این پنل نمایش داده نمی‌شود
  const isCreator = match.creatorPlayerProfileId === profile.playerProfileId;
  if (!isCreator) return null;

  const isPublicLink = friendId === "";
  const inviteLink = invite && typeof window !== "undefined"
    ? `${window.location.origin}/matches/join/${invite.token}`
    : "";

  async function copyLink() {
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
    } catch {
      setMessage("کپی خودکار ممکن نشد؛ لینک را دستی کپی کنید.");
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    setCopied(false);

    const maxUses = isPublicLink && maxUsesInput.trim() !== "" ? Number(maxUsesInput) : null;
    if (maxUses !== null && (!Number.isInteger(maxUses) || maxUses < 1 || maxUses > 100)) {
      setMessage("حداکثر تعداد استفاده باید عددی بین ۱ تا ۱۰۰ باشد.");
      setBusy(false);
      return;
    }

    const expiresAt = expiryDays > 0
      ? new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000).toISOString()
      : null;

    try {
      const result = await apiMutate<InviteCreateResult>(`matches/${matchId}/invites`, {
        invitedPlayerProfileId: isPublicLink ? null : Number(friendId),
        expiresAt,
        maxUses,
      });
      setInvite(result);
    } catch (err) {
      setMessage(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel stack-sm" aria-labelledby="invites-heading">
      <h2 id="invites-heading" className="h3">دعوت به بازی</h2>
      <p className="muted small">
        لینک دعوت فقط یک‌بار و همین‌جا نشان داده می‌شود؛ بعد از ساخت آن را کپی و برای بازیکنان بفرستید.
        بازیکن دعوت‌شده بدون نیاز به تأیید دوباره وارد بازی می‌شود.
      </p>

      {message ? <Notice tone="error">{message}</Notice> : null}

      {invite ? (
        <div className="stack-sm">
          <Notice tone="success">
            {isPublicLink
              ? "لینک دعوت ساخته شد. این لینک را ذخیره کنید؛ دوباره نشان داده نمی‌شود."
              : "دعوت‌نامه برای دوست شما ارسال شد."}
          </Notice>
          <div className="field">
            <label htmlFor="invite-link">لینک دعوت</label>
            <div className="row">
              <input id="invite-link" readOnly value={inviteLink} dir="ltr" style={{ minWidth: 240 }} />
              <button type="button" className="btn btn-primary" onClick={copyLink}>
                {copied ? "کپی شد" : "کپی لینک"}
              </button>
            </div>
          </div>
          {isPublicLink ? (
            <p className="muted small">با این لینک، هر کسی که آن را داشته باشد می‌تواند به بازی بپیوندد.</p>
          ) : (
            <p className="muted small">این لینک فقط برای همان دوست قابل استفاده است.</p>
          )}
        </div>
      ) : null}

      <form className="stack-sm" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="invite-friend">مخاطب دعوت</label>
          <select
            id="invite-friend"
            value={friendId}
            onChange={(event) => setFriendId(event.target.value)}
          >
            <option value="">لینک عمومی (همه)</option>
            {(friends ?? []).map((friend) => (
              <option key={friend.playerProfileId} value={friend.playerProfileId}>
                {friend.name}
              </option>
            ))}
          </select>
        </div>

        <div className="row">
          <div className="field">
            <label htmlFor="invite-expiry">اعتبار دعوت</label>
            <select
              id="invite-expiry"
              value={expiryDays}
              onChange={(event) => setExpiryDays(Number(event.target.value))}
            >
              {EXPIRY_OPTIONS.map((option) => (
                <option key={option.days} value={option.days}>{option.label}</option>
              ))}
            </select>
          </div>

          {isPublicLink ? (
            <div className="field">
              <label htmlFor="invite-max-uses">حداکثر تعداد استفاده (خالی = نامحدود)</label>
              <input
                id="invite-max-uses"
                type="number"
                inputMode="numeric"
                min={1}
                max={100}
                dir="ltr"
                style={{ width: 120 }}
                value={maxUsesInput}
                onChange={(event) => setMaxUsesInput(event.target.value)}
              />
            </div>
          ) : null}
        </div>

        <div className="row">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "در حال ساخت…" : "ساخت دعوت‌نامه"}
          </button>
          {friends && friends.length === 0 && !isPublicLink ? (
            <span className="muted small">هنوز دوستی ندارید؛ لینک عمومی را بفرستید.</span>
          ) : null}
        </div>

        <p className="muted small">
          بازی فعلی {formatCount(match.participants.length)} بازیکن دارد؛ دعوت مستقیم فقط برای دوستان تأییدشده ممکن است.
        </p>
      </form>
    </section>
  );
}


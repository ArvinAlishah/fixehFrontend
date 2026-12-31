"use client";

import { useState, type FormEvent } from "react";
import useSWR, { mutate } from "swr";
import { Notice } from "@/components/notice";
import { TomanInput } from "@/components/ui/toman-input";
import { ApiError, errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { formatPrice } from "@/lib/format";
import type { Profile } from "@/lib/profile";
import {
  COST_SPLIT_CUSTOM,
  COST_SPLIT_LABELS,
  PAY_METHOD_GATEWAY,
  PAY_METHOD_WALLET,
  SHARES_ERRORS,
  type MatchPayMethod,
  type MatchPayResult,
  type MatchShare,
  type MatchSocialDetail,
} from "@/lib/match-social";

// تقسیم هزینه‌ی مچ: نمایش سهم‌ها، تعیین سهم دلخواه توسط سازنده و پرداخت سهم خود
// سازنده همه‌ی سهم‌ها را می‌بیند؛ شرکت‌کننده فقط سهم خودش را

function errorText(error: unknown): string {
  const code = error instanceof ApiError ? error.code : undefined;
  return (code && SHARES_ERRORS[code]) || errorMessage(error);
}

export function MatchSharesPanel({ matchId }: { matchId: number }) {
  const sharesKey = proxyPath(`matches/${matchId}/shares`);
  const { data: shares, error, isLoading } = useSWR<MatchShare[]>(sharesKey, apiFetcher, { shouldRetryOnError: false });
  const { data: match } = useSWR<MatchSocialDetail>(proxyPath(`matches/${matchId}`), apiFetcher);
  const { data: profile } = useSWR<Profile>(proxyPath("profile"), apiFetcher);

  const [message, setMessage] = useState<string | null>(null);
  const [payBusy, setPayBusy] = useState(false);

  // فرم تعیین سهم دلخواه (فقط سازنده)
  const [editing, setEditing] = useState(false);
  const [amounts, setAmounts] = useState<Record<number, string>>({});
  const [saveBusy, setSaveBusy] = useState(false);

  // غیرعضوها ۴۰۴ می‌گیرند؛ پنل برایشان نمایش داده نمی‌شود
  if (error) return null;
  if (isLoading) return null;
  if (!shares || shares.length === 0) return null;

  const isCreator = !!(match && profile && match.creatorPlayerProfileId === profile.playerProfileId);
  const myRow = profile ? shares.find((s) => s.playerProfileId === profile.playerProfileId) ?? null : null;
  const canPay = !!(myRow && !myRow.isCreator);
  const myRemaining = myRow && myRow.shareAmount !== null ? myRow.shareAmount - myRow.paidAmount : null;
  const hasCourtSelection = !!match?.clubId; // BookingService sets ClubId when the court is booked.
  const canEditShares = !!(isCreator && match && match.costSplitType === COST_SPLIT_CUSTOM && hasCourtSelection && !editing);

  function startEdit() {
    if (!shares) return;
    const next: Record<number, string> = {};
    for (const row of shares) {
      if (!row.isCreator) next[row.participantId] = row.shareAmount !== null ? String(row.shareAmount) : "";
    }
    setAmounts(next);
    setEditing(true);
    setMessage(null);
  }

  async function saveShares(event: FormEvent) {
    event.preventDefault();
    if (!shares || !match) return;
    const others = shares.filter((s) => !s.isCreator);
    const entries: { participantId: number; amount: number }[] = [];

    for (const row of others) {
      const raw = (amounts[row.participantId] ?? "").trim();
      const value = Number(raw);
      if (raw === "" || !Number.isFinite(value) || value < 0) {
        setMessage("سهم همه‌ی بازیکنان را با عددی مساوی یا بزرگ‌تر از صفر وارد کنید.");
        return;
      }
      entries.push({ participantId: row.participantId, amount: value });
    }

    const sum = entries.reduce((total, item) => total + item.amount, 0);
    const creatorShare = match.totalCost - sum;
    if (creatorShare < 0) {
      setMessage("مجموع سهم بازیکنان از کل هزینه بیشتر است.");
      return;
    }

    setSaveBusy(true);
    setMessage(null);
    try {
      await apiMutate(`matches/${matchId}/shares`, { shares: entries }, "PUT");
      await mutate(sharesKey);
      setEditing(false);
    } catch (err) {
      setMessage(errorText(err));
    } finally {
      setSaveBusy(false);
    }
  }

  async function payShare(method: MatchPayMethod) {
    setPayBusy(true);
    setMessage(null);
    try {
      const result = await apiMutate<MatchPayResult>(`matches/${matchId}/pay`, { method });
      if (result.redirectUrl) {
        window.location.assign(result.redirectUrl);
        return;
      }
      setMessage("سهم شما با موفقیت پرداخت شد.");
      await Promise.all([
        mutate(sharesKey),
        mutate(proxyPath("wallet")),
        mutate((key) => typeof key === "string" && key.startsWith(proxyPath("wallet"))),
      ]);
    } catch (err) {
      setMessage(errorText(err));
    } finally {
      setPayBusy(false);
    }
  }

  const othersSum = shares.filter((s) => !s.isCreator).reduce((total, s) => total + (s.shareAmount ?? 0), 0);
  const creatorShareDisplay = match ? match.totalCost - othersSum : null;

  return (
    <section className="panel stack-sm" aria-labelledby="shares-heading">
      <h2 id="shares-heading" className="h3">تقسیم هزینه</h2>

      {message ? <Notice tone="error">{message}</Notice> : null}
      {match ? (
        <p className="muted small">
          کل هزینه: {formatPrice(match.totalCost)} • روش: {COST_SPLIT_LABELS[match.costSplitType] ?? match.costSplitType}
        </p>
      ) : null}

      {editing ? (
        <form className="stack-sm" onSubmit={saveShares} noValidate>
          <p className="muted small">
            سهم هر بازیکن را وارد کنید؛ سهم خودتان به‌صورت خودکار «کل هزینه منهای مجموع بقیه» محاسبه می‌شود.
          </p>
          {shares.filter((s) => !s.isCreator).map((row) => (
            <div key={row.participantId} className="row">
              <span className="grow">{row.name}</span>
              <TomanInput
                id={`match-share-${row.participantId}`}
                value={amounts[row.participantId] ?? ""}
                onChange={(value) => setAmounts({ ...amounts, [row.participantId]: value })}
                min={0}
                className="match-share-money"
              />
            </div>
          ))}
          {match && creatorShareDisplay !== null ? (
            <p className="small">
              سهم سازنده: <strong>{formatPrice(Math.max(0, creatorShareDisplay))}</strong>
            </p>
          ) : null}
          <div className="row">
            <button type="submit" className="btn btn-primary" disabled={saveBusy}>
              {saveBusy ? "در حال ذخیره…" : "ذخیره‌ی سهم‌ها"}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setEditing(false)}
              disabled={saveBusy}
            >
              انصراف
            </button>
          </div>
        </form>
      ) : (
        <div className="stack-sm">
          {isCreator && match?.costSplitType === COST_SPLIT_CUSTOM && !hasCourtSelection ? (
            <Notice>برای تعیین سهم دلخواه، اول زمین بازی را انتخاب و رزرو کن. بعد از تأیید بازیکنان، سهم هر نفر اینجا قابل تنظیم است.</Notice>
          ) : null}
          <div className="row muted small" aria-hidden="true">
            <span className="grow">بازیکن</span>
            <span style={{ minWidth: 96, textAlign: "center" }}>سهم</span>
            <span style={{ minWidth: 96, textAlign: "center" }}>پرداخت‌شده</span>
            <span style={{ minWidth: 96, textAlign: "center" }}>باقی‌مانده</span>
          </div>
          {shares.map((row) => {
            const remaining = row.shareAmount !== null ? row.shareAmount - row.paidAmount : null;
            return (
              <div key={row.participantId} className="row">
                <span className="grow">
                  {row.name} {row.isCreator ? <span className="badge badge-neutral">سازنده</span> : null}
                </span>
                <span className="small" style={{ minWidth: 96, textAlign: "center" }}>
                  {row.shareAmount !== null ? formatPrice(row.shareAmount) : "—"}
                </span>
                <span className="small" style={{ minWidth: 96, textAlign: "center" }}>
                  {formatPrice(row.paidAmount)}
                </span>
                <span className="small" style={{ minWidth: 96, textAlign: "center" }}>
                  {remaining !== null ? formatPrice(Math.max(0, remaining)) : "—"}
                </span>
              </div>
            );
          })}

          {canEditShares ? (
            <div className="row">
              <button type="button" className="btn btn-ghost" onClick={startEdit}>تعیین سهم دلخواه</button>
            </div>
          ) : null}

          {canPay && myRow ? (
            <div className="stack-sm">
              <p className="small">
                {myRow.shareAmount === null
                  ? "سازنده هنوز سهم شما را تعیین نکرده است."
                  : myRemaining !== null && myRemaining > 0
                    ? <>باقی‌مانده‌ی سهم شما: <strong>{formatPrice(myRemaining)}</strong></>
                    : "سهم شما کامل پرداخت شده است."}
              </p>
              {myRemaining !== null && myRemaining > 0 ? (
                <div className="row">
                  <button type="button" className="btn btn-primary" disabled={payBusy} onClick={() => payShare(PAY_METHOD_WALLET)}>
                    {payBusy ? "در حال پرداخت…" : "پرداخت از کیف پول"}
                  </button>
                  <button type="button" className="btn btn-ghost" disabled={payBusy} onClick={() => payShare(PAY_METHOD_GATEWAY)}>
                    پرداخت با درگاه بانکی
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}

          {isCreator ? (
            <p className="muted small">سهم شما به‌عنوان سازنده، از مسیر پرداخت رزرو زمین تسویه می‌شود.</p>
          ) : null}
        </div>
      )}
    </section>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import useSWR, { mutate } from "swr";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { formatDateTime, parseApiDateTime, formatPrice } from "@/lib/format";
import { PageHead, QueryState } from "./admin-ui";

// بررسی درخواست‌های برداشت در انتظار (در صف بررسی یا در صف واریز)

type PendingWithdrawal = {
  id: number;
  amount: number;
  iban: string;
  status: number;
  rejectionReason: string | null;
  trackingCode: string | null;
  createdAt: string;
  paidAt: string | null;
};

const STATUS_LABELS: Record<number, { label: string; tone: string }> = {
  1: { label: "در انتظار بررسی", tone: "badge-warning" },
  2: { label: "تأیید شده و در صف واریز", tone: "badge-info" },
};

const LIST_KEY = proxyPath("wallet/withdrawals/pending");

function ApproveButton({ item, onDone, onError }: { item: PendingWithdrawal; onDone: () => void; onError: (message: string) => void }) {
  const [busy, setBusy] = useState(false);

  async function approve() {
    setBusy(true);
    try {
      await apiMutate(`wallet/withdrawals/${item.id}/approve`);
      onDone();
    } catch (err) {
      onError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" className="btn btn-primary" onClick={approve} disabled={busy}>
      {busy ? "در حال تأیید…" : "تأیید"}
    </button>
  );
}

function PaidForm({ item, onDone, onError }: { item: PendingWithdrawal; onDone: () => void; onError: (message: string) => void }) {
  const [trackingCode, setTrackingCode] = useState(item.trackingCode ?? "");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const code = trackingCode.trim();
    if (code === "") {
      onError("کد پیگیری واریز را وارد کنید.");
      return;
    }
    setBusy(true);
    try {
      await apiMutate(`wallet/withdrawals/${item.id}/paid`, { trackingCode: code });
      onDone();
    } catch (err) {
      onError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="admin-reject-form" onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor={`wd-code-${item.id}`}>کد پیگیری واریز</label>
        <input
          id={`wd-code-${item.id}`}
          dir="ltr"
          maxLength={100}
          value={trackingCode}
          onChange={(event) => setTrackingCode(event.target.value)}
        />
      </div>
      <div className="admin-row-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "در حال ثبت…" : "ثبت واریز"}
        </button>
      </div>
    </form>
  );
}

function RejectForm({ item, onDone, onError }: { item: PendingWithdrawal; onDone: () => void; onError: (message: string) => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const text = reason.trim();
    if (text.length < 3) {
      onError("دلیل رد را بنویسید (حداقل ۳ حرف).");
      return;
    }
    setBusy(true);
    try {
      await apiMutate(`wallet/withdrawals/${item.id}/reject`, { reason: text });
      onDone();
    } catch (err) {
      onError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="admin-reject-form" onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor={`wd-reason-${item.id}`}>دلیل رد (مبلغ به کیف پول کاربر برمی‌گردد)</label>
        <textarea
          id={`wd-reason-${item.id}`}
          className="admin-textarea"
          rows={2}
          maxLength={1000}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </div>
      <div className="admin-row-actions">
        <button type="submit" className="btn btn-danger" disabled={busy}>
          {busy ? "در حال ثبت…" : "ثبت رد"}
        </button>
      </div>
    </form>
  );
}

export function WithdrawalsAdmin() {
  const { data, error, isLoading, mutate: reload } = useSWR<PendingWithdrawal[]>(LIST_KEY, apiFetcher, { shouldRetryOnError: false });

  const [paidOpenId, setPaidOpenId] = useState<number | null>(null);
  const [rejectOpenId, setRejectOpenId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  function refresh() {
    return mutate(LIST_KEY);
  }

  return (
    <>
      <PageHead title="درخواست‌های برداشت" subtitle="برداشت‌های در انتظار بررسی و در صف واریز؛ پس از واریز بانکی، کد پیگیری را ثبت کنید" />

      {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}

      <QueryState isLoading={isLoading} error={error} onRetry={() => void reload()}>
        {data && data.length === 0 ? <p className="admin-empty">درخواست برداشت بازی در صف نیست.</p> : null}
        <ul className="admin-list">
          {data?.map((item) => {
            const statusMeta = STATUS_LABELS[item.status] ?? { label: String(item.status), tone: "badge-neutral" };
            return (
              <li key={item.id} className="admin-row">
                <div className="admin-row-main">
                  <div className="admin-row-actions">
                    <h2 className="admin-row-title">{formatPrice(item.amount)}</h2>
                    <span className={`badge ${statusMeta.tone}`}>{statusMeta.label}</span>
                  </div>
                  <p className="admin-row-meta">
                    شبا: <span dir="ltr">{item.iban}</span>
                  </p>
                  <p className="admin-row-meta">ثبت درخواست: {formatDateTime(parseApiDateTime(item.createdAt))}</p>
                </div>

                <div className="admin-row-actions" style={{ flexDirection: "column", alignItems: "stretch" }}>
                  {item.status === 1 ? <ApproveButton item={item} onDone={() => { setNotice({ tone: "success", text: "درخواست تأیید شد و در صف واریز قرار گرفت." }); void refresh(); }} onError={(text) => setNotice({ tone: "error", text })} /> : null}

                  {item.status === 2 ? (
                    paidOpenId === item.id ? (
                      <PaidForm
                        item={item}
                        onDone={() => { setPaidOpenId(null); setNotice({ tone: "success", text: "واریز ثبت شد." }); void refresh(); }}
                        onError={(text) => setNotice({ tone: "error", text })}
                      />
                    ) : (
                      <button type="button" className="btn btn-primary" onClick={() => { setPaidOpenId(item.id); setRejectOpenId(null); }}>
                        پرداخت شد
                      </button>
                    )
                  ) : null}

                  {rejectOpenId === item.id ? (
                    <RejectForm
                      item={item}
                      onDone={() => { setRejectOpenId(null); setNotice({ tone: "success", text: "درخواست رد شد و مبلغ به کیف پول کاربر برگشت." }); void refresh(); }}
                      onError={(text) => setNotice({ tone: "error", text })}
                    />
                  ) : (
                    <button type="button" className="btn btn-danger" onClick={() => { setRejectOpenId(item.id); setPaidOpenId(null); }}>
                      رد
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </QueryState>
    </>
  );
}

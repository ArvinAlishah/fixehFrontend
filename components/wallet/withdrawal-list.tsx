"use client";

import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import {
  WITHDRAWAL_STATUS_LABELS,
  WITHDRAWAL_STATUS_TONE,
  formatToman,
  formatWalletDate,
} from "@/lib/wallet";
import { useWithdrawals } from "@/lib/wallet-hooks";

export function WithdrawalList() {
  const { data, error, isLoading } = useWithdrawals();

  return (
    <section className="wallet-card" aria-labelledby="withdrawals-title">
      <h2 id="withdrawals-title">درخواست‌های برداشت</h2>

      {isLoading && <p className="wallet-muted">در حال بارگذاری...</p>}
      {error && <Notice tone="error">{errorMessage(error)}</Notice>}
      {data && data.length === 0 && <p className="wallet-muted">هنوز درخواست برداشتی ثبت نشده است.</p>}

      {data && data.length > 0 && (
        <ul className="wallet-list">
          {data.map((withdrawal) => (
            <li key={withdrawal.id} className="wallet-row">
              <div>
                <strong>{formatToman(withdrawal.amount)}</strong>
                <time dateTime={withdrawal.createdAt} className="wallet-muted">
                  {formatWalletDate(withdrawal.createdAt)}
                </time>
                {withdrawal.trackingCode && (
                  <span className="wallet-muted">کد پیگیری: {withdrawal.trackingCode}</span>
                )}
                {withdrawal.rejectionReason && (
                  <span className="wallet-muted">دلیل رد: {withdrawal.rejectionReason}</span>
                )}
              </div>
              <span
                className={`wallet-status wallet-status-${WITHDRAWAL_STATUS_TONE[withdrawal.status] ?? "pending"}`}
              >
                {WITHDRAWAL_STATUS_LABELS[withdrawal.status] ?? "نامشخص"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

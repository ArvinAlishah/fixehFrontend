"use client";

import Link from "next/link";
import { ApiError, errorMessage } from "@/lib/errors";
import { formatToman } from "@/lib/wallet";
import { useWallet } from "@/lib/wallet-hooks";
import { Notice } from "@/components/notice";
import { LedgerList } from "@/components/wallet/ledger-list";
import { TopUpForm } from "@/components/wallet/topup-form";
import { WithdrawForm } from "@/components/wallet/withdraw-form";
import { WithdrawalList } from "@/components/wallet/withdrawal-list";
import "@/components/wallet/wallet.css";

export function WalletOverview() {
  const { data: wallet, error, isLoading } = useWallet();

  if (isLoading) return <Notice>در حال بارگذاری کیف پول...</Notice>;

  if (error instanceof ApiError && error.status === 401) {
    return (
      <Notice>
        برای دیدن کیف پول ابتدا <Link href="/login">وارد شوید</Link>.
      </Notice>
    );
  }

  if (error) return <Notice tone="error">{errorMessage(error)}</Notice>;
  if (!wallet) return null;

  return (
    <div className="wallet-layout">
      <section className="wallet-hero" aria-label="خلاصه موجودی">
        <p>موجودی قابل استفاده</p>
        <strong>{formatToman(wallet.balance)}</strong>
        <span>در انتظار واریز: {formatToman(wallet.lockedBalance)}</span>
      </section>

      <div className="wallet-actions">
        <TopUpForm />
        <a href="/kyc">برای برداشت، احراز هویت لازم است.</a>
        <WithdrawForm />
      </div>

      <div className="wallet-history">
        <LedgerList />
        <WithdrawalList />
      </div>
    </div>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import { mutate } from "swr";
import { Notice } from "@/components/notice";
import { apiMutate } from "@/lib/fetcher";
import { errorMessage } from "@/lib/errors";
import { WITHDRAW_LIMITS, formatToman, isAmountInRange } from "@/lib/wallet";
import { isWalletKey } from "@/lib/wallet-hooks";

export function WithdrawForm() {
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(amount);

    if (!isAmountInRange(value, WITHDRAW_LIMITS)) {
      setSuccess(null);
      setError(`مبلغ برداشت باید بین ${formatToman(WITHDRAW_LIMITS.min)} و ${formatToman(WITHDRAW_LIMITS.max)} باشد.`);
      return;
    }

    setError(null);
    setSuccess(null);
    setIsSubmitting(true);
    try {
      await apiMutate("wallet/withdrawals", { amount: value });
      setAmount("");
      setSuccess(`درخواست برداشت ${formatToman(value)} ثبت شد.`);
      await mutate(isWalletKey);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="wallet-card" aria-labelledby="withdraw-title">
      <h2 id="withdraw-title">درخواست برداشت</h2>
      <p className="wallet-muted">
        واریز به شبای تأییدشده‌ی احراز هویت شما انجام می‌شود. مبلغ درخواستی تا زمان واریز در انتظار می‌ماند.
      </p>

      <form onSubmit={handleSubmit} className="wallet-form" noValidate>
        <label htmlFor="withdraw-amount">مبلغ (تومان)</label>
        <input
          id="withdraw-amount"
          name="amount"
          type="number"
          inputMode="numeric"
          dir="ltr"
          min={WITHDRAW_LIMITS.min}
          max={WITHDRAW_LIMITS.max}
          step={1}
          placeholder="مثلاً 100000"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
        />

        {error && <Notice tone="error">{error}</Notice>}
        {success && <Notice tone="success">{success}</Notice>}

        <button type="submit" className="wallet-submit" disabled={isSubmitting}>
          {isSubmitting ? "در حال ثبت..." : "ثبت درخواست برداشت"}
        </button>
      </form>
    </section>
  );
}

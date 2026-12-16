"use client";

import { useState, type FormEvent } from "react";
import { Notice } from "@/components/notice";
import { apiMutate } from "@/lib/fetcher";
import { errorMessage } from "@/lib/errors";
import { TOPUP_LIMITS, formatToman, isAmountInRange, type TopUpResult } from "@/lib/wallet";

const QUICK_AMOUNTS = [100_000, 500_000, 1_000_000];

export function TopUpForm() {
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = Number(amount);

    if (!isAmountInRange(value, TOPUP_LIMITS)) {
      setError(`مبلغ شارژ باید بین ${formatToman(TOPUP_LIMITS.min)} و ${formatToman(TOPUP_LIMITS.max)} باشد.`);
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      const result = await apiMutate<TopUpResult>("wallet/topup", { amount: value });
      if (!result?.redirectUrl) throw new Error("درگاه پرداخت آدرس بازگشت نداد. لطفاً دوباره تلاش کنید.");
      window.location.assign(result.redirectUrl);
    } catch (err) {
      setError(errorMessage(err));
      setIsSubmitting(false);
    }
  }

  return (
    <section className="wallet-card" aria-labelledby="topup-title">
      <h2 id="topup-title">شارژ کیف پول</h2>
      <p className="wallet-muted">پرداخت از طریق درگاه بانکی انجام می‌شود.</p>

      <form onSubmit={handleSubmit} className="wallet-form" noValidate>
        <label htmlFor="topup-amount">مبلغ (تومان)</label>
        <input
          id="topup-amount"
          name="amount"
          type="number"
          inputMode="numeric"
          dir="ltr"
          min={TOPUP_LIMITS.min}
          max={TOPUP_LIMITS.max}
          step={1}
          placeholder="مثلاً 500000"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
        />

        <div className="wallet-quick">
          {QUICK_AMOUNTS.map((quick) => (
            <button key={quick} type="button" onClick={() => setAmount(String(quick))}>
              {formatToman(quick)}
            </button>
          ))}
        </div>

        {error && <Notice tone="error">{error}</Notice>}

        <button type="submit" className="wallet-submit" disabled={isSubmitting}>
          {isSubmitting ? "در حال انتقال به درگاه..." : "پرداخت و شارژ"}
        </button>
      </form>
    </section>
  );
}

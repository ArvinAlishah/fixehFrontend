"use client";

import { useState, type FormEvent } from "react";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { toEnglishDigits } from "@/lib/jalali";

type Kyc = { status: number; rejectionReason: string | null };

export default function KycPage() {
  const { data, error, mutate } = useSWR<{ current: Kyc | null }>(proxyPath("kyc/me"), apiFetcher);
  const [failure, setFailure] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    setFailure(null);
    try {
      const nationalCode = toEnglishDigits(String(f.get("nationalCode") ?? "")).replace(/\s+/g, "");
      const iban = toEnglishDigits(String(f.get("iban") ?? "")).replace(/[\s-]+/g, "").toUpperCase();
      await apiMutate("kyc", { fullName: f.get("fullName"), nationalCode, iban });
      await mutate();
    } catch (caught) {
      setFailure(errorMessage(caught));
    }
  }

  const current = data?.current;
  return (
    <div className="container narrow stack">
      <h1 className="h2">احراز هویت</h1>
      {error || failure ? <Notice tone="error">{failure ?? errorMessage(error)}</Notice> : null}
      {current?.status === 1 ? <p className="panel">درخواست شما در انتظار بررسی است.</p> : null}
      {current?.status === 2 ? <p className="panel">هویت شما تأیید شده است.</p> : null}
      {current?.status === 3 ? <Notice tone="error">{`رد شد: ${current.rejectionReason ?? ""}`}</Notice> : null}
      {data && (!current || current.status === 3) ? (
        <form className="panel stack" onSubmit={submit}>
          <label className="field">نام و نام خانوادگی<input name="fullName" required maxLength={200} /></label>
          <label className="field">کد ملی<input name="nationalCode" required pattern="[0-9۰-۹]{10}" inputMode="numeric" dir="ltr" /></label>
          <label className="field">شبا<input name="iban" required pattern="[Ii][Rr][0-9۰-۹]{24}" dir="ltr" autoComplete="off" placeholder="IR..." /></label>
          <button type="submit" className="btn btn-primary">ارسال برای بررسی</button>
        </form>
      ) : null}
    </div>
  );
}

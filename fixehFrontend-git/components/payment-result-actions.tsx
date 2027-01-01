"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export function PaymentResultActions({ destinationHref, destinationLabel }: { destinationHref: string; destinationLabel: string }) {
  const [matchId, setMatchId] = useState<string | null>(null);

  useEffect(() => {
    const value = window.sessionStorage.getItem("fixeh:pendingMatchReturn");
    if (value && /^\d+$/.test(value)) setMatchId(value);
  }, []);

  function clearMatchReturn() {
    window.sessionStorage.removeItem("fixeh:pendingMatchReturn");
  }

  return (
    <div className="row payment-result-actions">
      {matchId ? (
        <Link className="btn btn-primary" href={`/matches/${matchId}`} onClick={clearMatchReturn}>
          بازگشت به بازی و پیگیری وضعیت
        </Link>
      ) : (
        <Link className="btn btn-primary" href={destinationHref}>{destinationLabel}</Link>
      )}
      <Link className="btn btn-ghost" href="/bookings">رزروهای من</Link>
      <Link className="btn btn-ghost" href="/clubs">جستجوی زمین</Link>
    </div>
  );
}

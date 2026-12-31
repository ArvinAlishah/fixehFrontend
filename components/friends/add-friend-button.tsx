"use client";

import { useState } from "react";
import { apiMutate } from "@/lib/fetcher";

// ارسال درخواست دوستی از صفحه‌ی بازی؛ اگر کاربر وارد نشده یا خودش باشد، سرور خطا می‌دهد و دکمه پیام را نشان می‌دهد
export function AddFriendButton({ playerProfileId }: { playerProfileId: number }) {
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function send() {
    setState("busy");
    setError(null);
    try {
      await apiMutate("friends/requests", { playerProfileId });
      setState("sent");
    } catch (e) {
      setError(e instanceof Error ? e.message : "ارسال نشد.");
      setState("error");
    }
  }

  if (state === "sent") return <span className="badge badge-success">درخواست ارسال شد</span>;
  return (
    <span className="row">
      <button type="button" className="btn btn-ghost" onClick={send} disabled={state === "busy"}>{state === "busy" ? "…" : "افزودن دوست"}</button>
      {error ? <span className="small" role="alert" style={{ color: "var(--danger, #dc2626)" }}>{error}</span> : null}
    </span>
  );
}

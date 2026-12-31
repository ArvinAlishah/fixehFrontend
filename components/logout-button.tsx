"use client";

import { useState } from "react";
import { Notice } from "@/components/notice";

export function LogoutButton() {
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogout() {
    setIsLoggingOut(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", cache: "no-store" });
      if (!response.ok) throw new Error("خروج از حساب انجام نشد. دوباره تلاش کنید.");
      window.location.replace("/");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "خروج از حساب انجام نشد.");
      setIsLoggingOut(false);
    }
  }

  return (
    <div className="stack-sm">
      {error ? <Notice tone="error">{error}</Notice> : null}
      <button type="button" className="btn btn-ghost" onClick={handleLogout} disabled={isLoggingOut}>
        {isLoggingOut ? "در حال خروج…" : "خروج از حساب"}
      </button>
    </div>
  );
}

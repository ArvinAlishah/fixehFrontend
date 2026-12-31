"use client";

import { useState } from "react";

export function MatchPageLink({ matchId, isPublic }: { matchId: number; isPublic: boolean }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function copyPageLink() {
    const url = `${window.location.origin}/matches/${matchId}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setError(null);
    } catch {
      setError("کپی خودکار ممکن نشد؛ آدرس صفحه را از نوار مرورگر کپی کن.");
    }
  }

  return (
    <div className="match-page-link">
      <button type="button" className="btn btn-ghost" onClick={copyPageLink}>
        {copied ? "لینک صفحه کپی شد" : isPublic ? "کپی لینک عمومی بازی" : "کپی لینک صفحه بازی"}
      </button>
      <p className="muted small">{isPublic ? "با این لینک، صفحه بازی در فیکسه باز می‌شود و بازیکنان می‌توانند جزئیات و ظرفیت را ببینند." : "این لینک صفحه بازی است؛ برای ورود به بازی خصوصی باید دعوت‌نامه معتبر داشته باشند."}</p>
      {error ? <p className="small" role="status">{error}</p> : null}
    </div>
  );
}

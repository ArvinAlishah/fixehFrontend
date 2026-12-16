"use client";

import { useState } from "react";
import { errorMessage } from "@/lib/errors";
import { apiMutate } from "@/lib/fetcher";

// نشان «ویژه» برای باشگاه/زمین: PUT admin/featured/clubs/{id}?value=true|false
// DTOهای ادمین مقدار فعلی را برنمی‌گردانند؛ چون PUT ایدمپوتنت است، هر دو اقدام بدون خطر در دسترس‌اند

type FeaturedToggleProps = {
  kind: "club" | "court";
  id: number;
};

export function FeaturedToggle({ kind, id }: FeaturedToggleProps) {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function setValue(value: boolean) {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      await apiMutate(`admin/featured/${kind}s/${id}?value=${value}`, undefined, "PUT");
      setDone(value ? "به ویژه‌ها اضافه شد." : "از ویژه‌ها حذف شد.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="admin-actions">
      <button type="button" className="btn btn-ghost" onClick={() => void setValue(true)} disabled={busy}>
        افزودن به ویژه‌ها
      </button>
      <button type="button" className="btn btn-ghost" onClick={() => void setValue(false)} disabled={busy}>
        حذف از ویژه‌ها
      </button>
      {done ? <span className="badge badge-success">{done}</span> : null}
      {error ? <span className="small admin-error" role="alert">{error}</span> : null}
    </span>
  );
}

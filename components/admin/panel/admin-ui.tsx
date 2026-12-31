"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { useToast } from "@/components/toast/toast-provider";
import { ErrorState, ListSkeleton } from "@/components/ui/state-views";
import { errorMessage } from "@/lib/errors";
import { formatCount } from "@/lib/format";

export function PageHead({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="admin-head">
      <div>
        <h1 className="h3">{title}</h1>
        {subtitle ? <p className="muted small">{subtitle}</p> : null}
      </div>
      {actions}
    </header>
  );
}

export function QueryState({
  isLoading, error, onRetry, children,
}: { isLoading: boolean; error: unknown; onRetry?: () => void; children: ReactNode }) {
  if (isLoading) return <ListSkeleton rows={5} label="در حال دریافت اطلاعات…" />;
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  return <>{children}</>;
}

export function Pager({ page, pageSize, total, onPage }: { page: number; pageSize: number; total: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <nav className="admin-pager" aria-label="صفحه‌بندی">
      <button type="button" className="btn btn-ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>قبلی</button>
      <span className="muted small">صفحه {formatCount(page)} از {formatCount(pages)} • {formatCount(total)} مورد</span>
      <button type="button" className="btn btn-ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>بعدی</button>
    </nav>
  );
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div className="admin-filters">{children}</div>;
}

export function StatCard({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "warn" }) {
  return (
    <div className={`admin-stat${tone === "warn" ? " admin-stat-warn" : ""}`}>
      <span className="admin-stat-label">{label}</span>
      <span className="admin-stat-value">{value}</span>
      {hint ? <span className="admin-stat-hint">{hint}</span> : null}
    </div>
  );
}

// هر اقدام مخرب ادمین دلیل می‌خواهد؛ دلیل در لاگ حسابرسی ذخیره می‌شود
export function ReasonAction({
  label, confirmLabel, tone = "danger", onConfirm,
}: { label: string; confirmLabel?: string; tone?: "danger" | "primary" | "ghost"; onConfirm: (reason: string) => Promise<void> }) {
  const toast = useToast();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (reason.trim().length < 3) {
      setError("دلیل را بنویسید (حداقل ۳ حرف).");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onConfirm(reason.trim());
      setOpen(false);
      setReason("");
      toast.success(`${label} انجام شد.`);
    } catch (e) {
      const message = errorMessage(e);
      setError(message);
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return <button type="button" className={`btn btn-${tone === "primary" ? "primary" : tone === "ghost" ? "ghost" : "danger"}`} onClick={() => setOpen(true)}>{label}</button>;
  }

  return (
    <form className="admin-reason" onSubmit={submit}>
      <label htmlFor={id} className="small b">دلیل «{label}»</label>
      <textarea id={id} rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
      {error ? <span className="small admin-error" role="alert">{error}</span> : null}
      <div className="admin-reason-actions">
        <button type="submit" className={`btn btn-${tone === "primary" ? "primary" : "danger"}`} disabled={busy}>{busy ? "در حال انجام…" : confirmLabel ?? "تأیید"}</button>
        <button type="button" className="btn btn-ghost" onClick={() => { setOpen(false); setError(null); }}>انصراف</button>
      </div>
    </form>
  );
}

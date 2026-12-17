"use client";

import { useState } from "react";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { errorMessage } from "@/lib/errors";
import { formatDateTime, parseApiDateTime } from "@/lib/format";
import type { AiApproval, AiKey, AiKeyCreated, AiScopeInfo } from "@/lib/types";
import { PageHead, QueryState, ReasonAction } from "./admin-ui";

// حالت هر دسترسی: ۱ = مستقیم انجام می‌دهد، ۲ = در صف تأیید ادمین می‌ماند
const MODE_LABEL: Record<number, string> = { 1: "مستقیم", 2: "با تأیید ادمین" };

const APPROVAL_STATUS: Record<number, string> = {
  1: "در انتظار تأیید",
  2: "تأییدشده",
  3: "ردشده",
  4: "اجرا شده",
  5: "ناموفق",
  6: "منقضی",
};

const EXPIRY_OPTIONS = [
  { hours: 1, label: "۱ ساعت" },
  { hours: 24, label: "۱ روز" },
  { hours: 168, label: "۱ هفته" },
  { hours: 720, label: "۱ ماه" },
  { hours: 2160, label: "۹۰ روز" },
];

export function AiKeysView() {
  const { data: scopes, error: scopesError, isLoading: scopesLoading } = useSWR<AiScopeInfo[]>(proxyPath("admin/ai/scopes"), apiFetcher);
  const { data: keys, error: keysError, isLoading: keysLoading, mutate: refreshKeys } = useSWR<AiKey[]>(proxyPath("admin/ai/keys"), apiFetcher);
  const { data: approvals, error: approvalsError, isLoading: approvalsLoading, mutate: refreshApprovals } = useSWR<AiApproval[]>(proxyPath("admin/ai/approvals"), apiFetcher);

  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState("");
  const [expiresInHours, setExpiresInHours] = useState(24);
  const [grants, setGrants] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [created, setCreated] = useState<AiKeyCreated | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  function toggleScope(scope: string) {
    setGrants((current) => {
      const next = { ...current };
      if (scope in next) delete next[scope];
      else next[scope] = 1;   // پیش‌فرض: مستقیم
      return next;
    });
  }

  function setMode(scope: string, mode: number) {
    setGrants((current) => ({ ...current, [scope]: mode }));
  }

  async function createKey() {
    if (name.trim().length < 2) {
      setFormError("نام کلید را بنویسید.");
      return;
    }
    const selected = Object.entries(grants);
    if (selected.length === 0) {
      setFormError("حداقل یک دسترسی انتخاب کنید.");
      return;
    }

    setBusy(true);
    setFormError(null);
    try {
      const result = await apiMutate<AiKeyCreated>("admin/ai/keys", {
        name: name.trim(),
        expiresInHours,
        scopes: selected.map(([scope, mode]) => ({ scope, mode })),
      });
      setCreated(result);
      setFormOpen(false);
      setName("");
      setGrants({});
      setCopied(false);
      await refreshKeys();
    } catch (e) {
      setFormError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function revoke(id: number) {
    setListError(null);
    try {
      await apiMutate(`admin/ai/keys/${id}/revoke`);
      await refreshKeys();
    } catch (e) {
      setListError(errorMessage(e));
    }
  }

  async function approve(id: number) {
    setListError(null);
    try {
      await apiMutate(`admin/ai/approvals/${id}/approve`);
      await refreshApprovals();
    } catch (e) {
      setListError(errorMessage(e));
    }
  }

  async function reject(id: number, reason: string) {
    setListError(null);
    try {
      await apiMutate(`admin/ai/approvals/${id}/reject`, { reason });
      await refreshApprovals();
    } catch (e) {
      setListError(errorMessage(e));
    }
  }

  async function copyKey() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.key);
      setCopied(true);
    } catch {
      // برخی مرورگرها اجازه نمی‌دهند؛ کاربر می‌تواند دستی کپی کند
    }
  }

  return (
    <>
      <PageHead
        title="کلید هوش مصنوعی"
        subtitle="کلید زمان‌دار بسازید، دسترسی‌های هر کلید را «مستقیم» یا «با تأیید» تعیین کنید و درخواست‌های AI را تأیید یا رد کنید"
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setFormOpen((open) => !open)} disabled={formOpen}>
            ساخت کلید جدید
          </button>
        }
      />

      {/* متن کلید فقط همین یک‌بار بعد از ساخت نمایش داده می‌شود */}
      {created ? (
        <section className="admin-filters" aria-label="کلید ساخته‌شده">
          <h2 className="h3">کلید «{created.info.name}» ساخته شد</h2>
          <Notice tone="info">
            متن کامل کلید فقط همین یک‌بار نمایش داده می‌شود؛ همین حالا آن را در جای امنی ذخیره کنید. در سرور فقط هش آن نگه داشته می‌شود.
          </Notice>
          <div className="admin-reason-actions">
            <code dir="ltr" className="admin-json">{created.key}</code>
            <button type="button" className="btn btn-ghost" onClick={copyKey}>{copied ? "کپی شد ✓" : "کپی کلید"}</button>
            <button type="button" className="btn btn-ghost" onClick={() => setCreated(null)}>بستن</button>
          </div>
        </section>
      ) : null}

      {formOpen ? (
        <section className="admin-filters" aria-label="فرم ساخت کلید">
          <div className="field">
            <label htmlFor="ai-name">نام کلید (مثلاً «دستیار تلگرام»)</label>
            <input id="ai-name" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="ai-expiry">مدت اعتبار</label>
            <select id="ai-expiry" value={expiresInHours} onChange={(e) => setExpiresInHours(Number(e.target.value))}>
              {EXPIRY_OPTIONS.map((option) => (
                <option key={option.hours} value={option.hours}>{option.label}</option>
              ))}
            </select>
          </div>

          <fieldset>
            <legend className="legend">دسترسی‌ها و نحوه‌ی اجرا</legend>
            {scopesError ? <Notice tone="error">{errorMessage(scopesError)}</Notice> : null}
            {scopesLoading ? <p className="muted" role="status">در حال دریافت دسترسی‌ها…</p> : null}
            <ul className="stack">
              {(scopes ?? []).map((scope) => (
                <li key={scope.scope}>
                  <label>
                    <input
                      type="checkbox"
                      checked={scope.scope in grants}
                      onChange={() => toggleScope(scope.scope)}
                    />{" "}
                    <span className="b">{scope.label}</span>{" "}
                    <span className="muted small">({scope.kind === "read" ? "خواندن" : "نوشتن"}) — {scope.description}</span>
                  </label>
                  {scope.scope in grants ? (
                    <select
                      aria-label={`نحوه‌ی اجرای ${scope.label}`}
                      value={grants[scope.scope]}
                      onChange={(e) => setMode(scope.scope, Number(e.target.value))}
                    >
                      <option value={1}>{MODE_LABEL[1]}</option>
                      <option value={2}>{MODE_LABEL[2]}</option>
                    </select>
                  ) : null}
                </li>
              ))}
            </ul>
          </fieldset>

          {formError ? <Notice tone="error">{formError}</Notice> : null}
          <div className="admin-reason-actions">
            <button type="button" className="btn btn-primary" onClick={createKey} disabled={busy}>{busy ? "در حال ساخت…" : "ساخت کلید"}</button>
            <button type="button" className="btn btn-ghost" onClick={() => { setFormOpen(false); setFormError(null); }}>انصراف</button>
          </div>
        </section>
      ) : null}

      {listError ? <Notice tone="error">{listError}</Notice> : null}

      <section aria-label="کلیدهای ساخته‌شده">
        <h2 className="h3">کلیدها</h2>
        <QueryState isLoading={keysLoading} error={keysError} onRetry={() => void refreshKeys()}>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>نام</th><th>پیشوند</th><th>اعتبار تا</th><th>آخرین استفاده</th><th>دسترسی‌ها</th><th>وضعیت</th><th>عملیات</th></tr></thead>
              <tbody>
                {keys?.length === 0 ? <tr><td colSpan={7} className="muted">کلیدی ساخته نشده است.</td></tr> : null}
                {keys?.map((key) => (
                  <tr key={key.id}>
                    <td className="b">{key.name}</td>
                    <td dir="ltr">{key.keyPrefix}…</td>
                    <td>{formatDateTime(parseApiDateTime(key.expiresAt))}</td>
                    <td>{key.lastUsedAt ? formatDateTime(parseApiDateTime(key.lastUsedAt)) : "—"}</td>
                    <td>
                      <details>
                        <summary className="small">{key.scopes.length} دسترسی</summary>
                        <ul className="stack small">
                          {key.scopes.map((grant) => (
                            <li key={grant.scope}>{grant.scope} — {MODE_LABEL[grant.mode] ?? grant.mode}</li>
                          ))}
                        </ul>
                      </details>
                    </td>
                    <td>
                      {key.isRevoked ? (
                        <span className="badge">باطل‌شده</span>
                      ) : key.isEffective ? (
                        <span className="badge badge-info">فعال</span>
                      ) : (
                        <span className="badge">منقضی</span>
                      )}
                    </td>
                    <td>
                      {key.isEffective ? (
                        <ReasonAction label="ابطال کلید" confirmLabel="ابطال قطعی" onConfirm={(reason) => revoke(key.id)} />
                      ) : (
                        <span className="muted small">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </QueryState>
      </section>

      <section aria-label="صف تأیید هوش مصنوعی">
        <h2 className="h3">صف تأیید دستورهای هوش مصنوعی</h2>
        <p className="muted small">دسترسی‌هایی که «با تأیید ادمین» هستند، تا وقتی اینجا تأیید نشوند اجرا نمی‌شوند (۲۴ ساعت اعتبار دارند).</p>
        <QueryState isLoading={approvalsLoading} error={approvalsError} onRetry={() => void refreshApprovals()}>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>زمان</th><th>کلید</th><th>دستور</th><th>هدف</th><th>دلیل AI</th><th>وضعیت</th><th>عملیات</th></tr></thead>
              <tbody>
                {approvals?.length === 0 ? <tr><td colSpan={7} className="muted">درخواستی در صف نیست.</td></tr> : null}
                {approvals?.map((approval) => (
                  <tr key={approval.id}>
                    <td>{formatDateTime(parseApiDateTime(approval.createdAt))}</td>
                    <td className="b">{approval.keyName}</td>
                    <td>{approval.actionLabel || approval.action}</td>
                    <td>#{approval.targetId}</td>
                    <td>{approval.reason}</td>
                    <td>
                      <span className={`badge ${approval.status === 1 ? "badge-info" : ""}`}>
                        {APPROVAL_STATUS[approval.status] ?? approval.status}
                      </span>
                      {approval.resultMessage ? <span className="muted small block">{approval.resultMessage}</span> : null}
                    </td>
                    <td>
                      {approval.status === 1 ? (
                        <div className="admin-reason-actions">
                          <button type="button" className="btn btn-primary" onClick={() => approve(approval.id)}>تأیید</button>
                          <ReasonAction label="رد" confirmLabel="رد قطعی" onConfirm={(reason) => reject(approval.id, reason)} />
                        </div>
                      ) : (
                        <span className="muted small">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </QueryState>
      </section>
    </>
  );
}

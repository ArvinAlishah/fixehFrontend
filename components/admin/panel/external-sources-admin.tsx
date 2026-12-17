"use client";

import { useState } from "react";
import useSWR, { mutate } from "swr";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { formatCount, formatDateTime, parseApiDateTime } from "@/lib/format";
import { PageHead, QueryState } from "./admin-ui";

// روشن/خاموش‌کردن منبع‌های داده‌ی بیرونی (مثل الو ورزش) و هم‌گام‌سازی دستی

type ExternalSource = {
  id: number;
  key: string;
  name: string;
  baseUrl: string;
  isEnabled: boolean;
  syncState: number;
  lastSyncStartedAt: string | null;
  lastSyncFinishedAt: string | null;
  lastSyncMessage: string | null;
  clubsCount: number;
  courtsCount: number;
};

const SYNC_STATE: Record<number, { label: string; tone: string }> = {
  0: { label: "بی‌کار", tone: "badge-neutral" },
  1: { label: "در حال اجرا", tone: "badge-info" },
  2: { label: "موفق", tone: "badge-success" },
  3: { label: "ناموفق", tone: "badge-danger" },
};

const LIST_KEY = proxyPath("admin/external-sources");

function ToggleForm({ source, enable, onDone, onError }: { source: ExternalSource; enable: boolean; onDone: () => void; onError: (message: string) => void }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    const text = reason.trim();
    if (text.length < 3) {
      onError("دلیل را بنویسید (حداقل ۳ حرف)؛ در لاگ حسابرسی ذخیره می‌شود.");
      return;
    }
    setBusy(true);
    try {
      await apiMutate(`admin/external-sources/${source.id}/${enable ? "enable" : "disable"}`, { reason: text });
      onDone();
    } catch (err) {
      onError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="admin-reject-form" onSubmit={(event) => { event.preventDefault(); void submit(); }} noValidate>
      <div className="field">
        <label htmlFor={`src-reason-${source.id}-${enable ? "on" : "off"}`}>
          دلیل {enable ? "روشن‌کردن" : "خاموش‌کردن"} منبع
        </label>
        <textarea
          id={`src-reason-${source.id}-${enable ? "on" : "off"}`}
          className="admin-textarea"
          rows={2}
          maxLength={500}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </div>
      <div className="admin-row-actions">
        <button type="submit" className={enable ? "btn btn-primary" : "btn btn-danger"} disabled={busy}>
          {busy ? "در حال ثبت…" : enable ? "روشن کردن" : "خاموش کردن"}
        </button>
      </div>
    </form>
  );
}

export function ExternalSourcesAdmin() {
  const { data, error, isLoading, mutate: reload } = useSWR<ExternalSource[]>(LIST_KEY, apiFetcher);

  const [openToggle, setOpenToggle] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error" | "info"; text: string } | null>(null);
  const [syncingId, setSyncingId] = useState<number | null>(null);

  async function sync(source: ExternalSource) {
    setSyncingId(source.id);
    setNotice(null);
    try {
      // 202 Accepted: هم‌گام‌سازی در پس‌زمینه اجرا می‌شود
      await apiMutate(`admin/external-sources/${source.id}/sync`);
      setNotice({ tone: "info", text: `هم‌گام‌سازی «${source.name}» آغاز شد؛ نتیجه را بعد از چند دقیقه در همین صفحه ببینید.` });
      await mutate(LIST_KEY);
    } catch (err) {
      setNotice({ tone: "error", text: errorMessage(err) });
    } finally {
      setSyncingId(null);
    }
  }

  return (
    <>
      <PageHead
        title="منابع داده‌ی بیرونی"
        subtitle="با خاموش‌کردن یک منبع، همه‌ی باشگاه‌های آن از سایت پنهان می‌شوند (داده حذف نمی‌شود)"
      />

      {notice ? <Notice tone={notice.tone}>{notice.text}</Notice> : null}

      <QueryState isLoading={isLoading} error={error} onRetry={() => void reload()}>
        {data && data.length === 0 ? <p className="admin-empty">منبع بیرونی ثبت نشده است.</p> : null}
        <ul className="admin-list">
          {data?.map((source) => {
            const syncMeta = SYNC_STATE[source.syncState] ?? { label: String(source.syncState), tone: "badge-neutral" };
            return (
              <li key={source.id} className="admin-row">
                <div className="admin-row-main">
                  <div className="admin-row-actions">
                    <h2 className="admin-row-title">{source.name}</h2>
                    <span className={`badge ${source.isEnabled ? "badge-success" : "badge-danger"}`}>
                      {source.isEnabled ? "روشن" : "خاموش"}
                    </span>
                    <span className={`badge ${syncMeta.tone}`}>هم‌گام‌سازی: {syncMeta.label}</span>
                  </div>
                  <p className="admin-row-meta">
                    نشانی: <span dir="ltr">{source.baseUrl}</span>
                  </p>
                  <p className="admin-row-meta">
                    {formatCount(source.clubsCount)} باشگاه • {formatCount(source.courtsCount)} زمین
                  </p>
                  <p className="admin-row-meta">
                    آخرین هم‌گام‌سازی:{" "}
                    {source.lastSyncFinishedAt
                      ? formatDateTime(parseApiDateTime(source.lastSyncFinishedAt))
                      : source.lastSyncStartedAt
                        ? `از ${formatDateTime(parseApiDateTime(source.lastSyncStartedAt))} در جریان است`
                        : "هنوز انجام نشده"}
                  </p>
                  {source.lastSyncMessage ? <p className="admin-row-meta">{source.lastSyncMessage}</p> : null}
                </div>

                <div className="admin-row-actions" style={{ flexDirection: "column", alignItems: "stretch" }}>
                  {openToggle === source.id ? (
                    <ToggleForm
                      source={source}
                      enable={!source.isEnabled}
                      onDone={() => {
                        setOpenToggle(null);
                        setNotice({ tone: "success", text: "وضعیت منبع به‌روزرسانی شد." });
                        void mutate(LIST_KEY);
                      }}
                      onError={(text) => setNotice({ tone: "error", text })}
                    />
                  ) : (
                    <button
                      type="button"
                      className={source.isEnabled ? "btn btn-danger" : "btn btn-primary"}
                      onClick={() => setOpenToggle(source.id)}
                    >
                      {source.isEnabled ? "خاموش کردن" : "روشن کردن"}
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn btn-ghost"
                    disabled={!source.isEnabled || syncingId === source.id}
                    onClick={() => void sync(source)}
                  >
                    {syncingId === source.id ? "در حال شروع…" : "هم‌گام‌سازی دستی"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </QueryState>
    </>
  );
}

"use client";

import { useState } from "react";
import useSWR from "swr";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { formatDateTime, parseApiDateTime } from "@/lib/format";
import { AUDIT_ACTIONS, type AuditLog, type Paged } from "@/lib/admin-panel";
import { toQuery } from "./admin-data";
import { PageHead, Pager, QueryState, Toolbar } from "./admin-ui";

const PAGE_SIZE = 30;

function pretty(json: string | null): string {
  if (!json) return "—";
  try { return JSON.stringify(JSON.parse(json), null, 2); } catch { return json; }
}

export function AuditView() {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState("");
  const [entityType, setEntityType] = useState("");

  const key = proxyPath(`admin/audit${toQuery({ action, entityType, page, pageSize: PAGE_SIZE })}`);
  const { data, error, isLoading, mutate } = useSWR<Paged<AuditLog>>(key, apiFetcher);

  return (
    <>
      <PageHead title="گزارش اقدامات (Audit)" subtitle="هر اقدام ادمین با دلیل، آی‌پی و زمان ثبت می‌شود و قابل حذف نیست" />
      <Toolbar>
        <div className="field">
          <label htmlFor="a-act">نوع اقدام</label>
          <select id="a-act" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}>
            <option value="">همه</option>
            {Object.entries(AUDIT_ACTIONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="a-ent">نوع موجودیت</label>
          <select id="a-ent" value={entityType} onChange={(e) => { setEntityType(e.target.value); setPage(1); }}>
            <option value="">همه</option>
            {["User", "CourtBooking", "Match", "MatchResult", "Coach", "Court", "Club"].map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </div>
      </Toolbar>

      <QueryState isLoading={isLoading} error={error} onRetry={() => void mutate()}>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>زمان</th><th>ادمین</th><th>اقدام</th><th>موجودیت</th><th>جزئیات</th><th>آی‌پی</th></tr></thead>
            <tbody>
              {data?.items.length === 0 ? <tr><td colSpan={6} className="muted">موردی ثبت نشده است.</td></tr> : null}
              {data?.items.map((log) => (
                <tr key={log.id}>
                  <td>{formatDateTime(parseApiDateTime(log.createdAt))}</td>
                  <td>{log.userName ?? (log.userId ? `#${log.userId}` : "سیستم")}</td>
                  <td>{AUDIT_ACTIONS[log.action] ?? log.action}</td>
                  <td>{log.entityType} {log.entityId ? `#${log.entityId}` : ""}</td>
                  <td>
                    <details>
                      <summary className="small">نمایش</summary>
                      <p className="small b">قبل</p><pre className="admin-json">{pretty(log.oldValuesJson)}</pre>
                      <p className="small b">بعد (و دلیل)</p><pre className="admin-json">{pretty(log.newValuesJson)}</pre>
                    </details>
                  </td>
                  <td dir="ltr">{log.ipAddress ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {data ? <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} /> : null}
      </QueryState>
    </>
  );
}

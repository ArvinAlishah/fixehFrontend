"use client";

import { Fragment, useState } from "react";
import useSWR from "swr";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { formatCount, formatDateTime, parseApiDateTime } from "@/lib/format";
import { errorMessage } from "@/lib/errors";
import type { AdminUserOverview, AdminUserRow, Paged } from "@/lib/admin-panel";
import { Notice } from "@/components/notice";
import { useAdminMutation, toQuery } from "./admin-data";
import { PageHead, Pager, QueryState, ReasonAction, Toolbar } from "./admin-ui";

const PAGE_SIZE = 20;
const ROLE_LABELS: Record<string, string> = { Player: "بازیکن", Coach: "مربی", ClubOwner: "مالک باشگاه", Staff: "کارمند باشگاه", Admin: "ادمین", SuperAdmin: "سوپرادمین" };

function UserDetail({ user }: { user: AdminUserRow }) {
  const run = useAdminMutation("users");
  const [role, setRole] = useState("Player");
  const [message, setMessage] = useState<string | null>(null);
  const { data, error, isLoading, mutate } = useSWR<AdminUserOverview>(proxyPath(`admin/users/${user.id}`), apiFetcher);

  async function roleAction(method: "POST" | "DELETE", name: string) {
    setMessage(null);
    try {
      if (method === "POST") await run(`admin/users/${user.id}/roles`, { role: name });
      else await run(`admin/users/${user.id}/roles/${encodeURIComponent(name)}`, undefined, "DELETE");
    } catch (e) {
      setMessage(errorMessage(e));
    }
  }

  return (
    <QueryState isLoading={isLoading} error={error} onRetry={() => void mutate()}>
      {data ? (
        <div className="admin-detail">
          <dl>
            <div><dt>ایمیل</dt><dd dir="ltr">{data.email ?? "—"}</dd></div>
            <div><dt>آخرین ورود</dt><dd>{data.lastLoginAt ? formatDateTime(parseApiDateTime(data.lastLoginAt)) : "—"}</dd></div>
            <div><dt>تعداد رزروها</dt><dd>{formatCount(data.bookings)}</dd></div>
            <div><dt>پروفایل مربی</dt><dd>{data.isCoach ? "دارد" : "ندارد"}</dd></div>
            <div><dt>بازی‌های ثبت‌شده</dt><dd>{data.stats ? formatCount(data.stats.played) : "—"}</dd></div>
            <div><dt>برد / باخت</dt><dd>{data.stats ? `${formatCount(data.stats.wins)} / ${formatCount(data.stats.losses)}` : "—"}</dd></div>
          </dl>

          <div>
            <p className="small b">نقش‌ها</p>
            <div className="admin-actions">
              {data.roles.map((r) => (
                <span key={r} className="badge badge-info">
                  {ROLE_LABELS[r] ?? r}{" "}
                  <button type="button" className="admin-chip-x" aria-label={`حذف نقش ${ROLE_LABELS[r] ?? r}`} onClick={() => roleAction("DELETE", r)}>×</button>
                </span>
              ))}
              <select aria-label="نقش جدید" value={role} onChange={(e) => setRole(e.target.value)}>
                {Object.entries(ROLE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <button type="button" className="btn btn-ghost" onClick={() => roleAction("POST", role)}>افزودن نقش</button>
            </div>
            {message ? <Notice tone="error">{message}</Notice> : null}
          </div>

          <div className="admin-actions">
            {user.isActive
              ? <ReasonAction label="غیرفعال‌سازی حساب" onConfirm={(reason) => run(`admin/users/${user.id}/deactivate`, { reason })} />
              : <ReasonAction label="فعال‌سازی حساب" tone="primary" onConfirm={(reason) => run(`admin/users/${user.id}/activate`, { reason })} />}
          </div>
        </div>
      ) : null}
    </QueryState>
  );
}

export function UsersView() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);

  const key = proxyPath(`admin/users${toQuery({ q, page, pageSize: PAGE_SIZE })}`);
  const { data, error, isLoading, mutate } = useSWR<Paged<AdminUserRow>>(key, apiFetcher);

  return (
    <>
      <PageHead title="کاربران" subtitle="مدیریت حساب‌ها، نقش‌ها و فعال/غیرفعال‌سازی؛ فقط سوپرادمین می‌تواند حساب ادمین‌ها را تغییر دهد" />
      <Toolbar>
        <div className="field"><label htmlFor="u-q">جستجو</label><input id="u-q" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="نام یا موبایل" /></div>
      </Toolbar>

      <QueryState isLoading={isLoading} error={error} onRetry={() => void mutate()}>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>#</th><th>نام</th><th>موبایل</th><th>نقش‌ها</th><th>وضعیت</th><th /></tr></thead>
            <tbody>
              {data?.items.length === 0 ? <tr><td colSpan={6} className="muted">کاربری پیدا نشد.</td></tr> : null}
              {data?.items.map((u) => (
                <Fragment key={u.id}>
                  <tr data-open={openId === u.id}>
                    <td>{u.id}</td>
                    <td>{u.name} {u.lastName}</td>
                    <td dir="ltr">{u.mobile}</td>
                    <td>{u.roles.map((r) => ROLE_LABELS[r] ?? r).join("، ") || "—"}</td>
                    <td><span className={`badge ${u.isActive ? "badge-success" : "badge-danger"}`}>{u.isActive ? "فعال" : "غیرفعال"}</span></td>
                    <td><button type="button" className="btn btn-ghost" aria-expanded={openId === u.id} onClick={() => setOpenId(openId === u.id ? null : u.id)}>{openId === u.id ? "بستن" : "مدیریت"}</button></td>
                  </tr>
                  {openId === u.id ? <tr><td colSpan={6} style={{ padding: 0 }}><UserDetail user={u} /></td></tr> : null}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
        {data ? <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} /> : null}
      </QueryState>
    </>
  );
}

"use client";

import { useState } from "react";
import useSWR from "swr";
import { EmptyState } from "@/components/ui/state-views";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { formatCount, formatPrice } from "@/lib/format";
import type { AdminCoachRow, Paged } from "@/lib/admin-panel";
import { useAdminMutation, toQuery } from "./admin-data";
import { PageHead, Pager, QueryState, ReasonAction, Toolbar } from "./admin-ui";

const PAGE_SIZE = 20;

export function CoachesView() {
  const run = useAdminMutation("coaches");
  const [page, setPage] = useState(1);
  const [verified, setVerified] = useState("");
  const [active, setActive] = useState("");
  const [q, setQ] = useState("");

  const key = proxyPath(`admin/coaches${toQuery({ verified, active, q, page, pageSize: PAGE_SIZE })}`);
  const { data, error, isLoading, mutate } = useSWR<Paged<AdminCoachRow>>(key, apiFetcher);
  const hasFilters = verified !== "" || active !== "" || q !== "" || page > 1;

  function clearFilters() {
    setQ("");
    setVerified("");
    setActive("");
    setPage(1);
  }

  return (
    <>
      <PageHead title="مربیان" subtitle="مربی زیرمجموعه‌ی پروفایل بازیکن است؛ تا تأیید شما در لیست عمومی نمایش داده نمی‌شود" />
      <Toolbar>
        <div className="field"><label htmlFor="c-q">جستجو</label><input id="c-q" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="نام، موبایل یا تخصص" /></div>
        <div className="field">
          <label htmlFor="c-v">تأیید</label>
          <select id="c-v" value={verified} onChange={(e) => { setVerified(e.target.value); setPage(1); }}>
            <option value="">همه</option><option value="false">در انتظار تأیید</option><option value="true">تأییدشده</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="c-a">فعال بودن</label>
          <select id="c-a" value={active} onChange={(e) => { setActive(e.target.value); setPage(1); }}>
            <option value="">همه</option><option value="true">فعال</option><option value="false">غیرفعال</option>
          </select>
        </div>
      </Toolbar>

      <QueryState isLoading={isLoading} error={error} onRetry={() => void mutate()}>
        {data && data.items.length === 0 ? (
          <EmptyState
            title={hasFilters ? "مربی‌ای با این فیلترها پیدا نشد" : "هنوز مربی‌ای ثبت نشده است"}
            description={
              hasFilters
                ? "جستجو یا فیلترها را تغییر دهید."
                : "پس از ثبت‌نام مربیان در پروفایل بازیکن، درخواست‌های تأیید اینجا نمایش داده می‌شوند."
            }
            action={
              hasFilters ? (
                <button type="button" className="btn btn-ghost" onClick={clearFilters}>
                  پاک کردن فیلترها
                </button>
              ) : undefined
            }
          />
        ) : null}
        {data && data.items.length > 0 ? (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>مربی</th><th>تخصص</th><th>سابقه</th><th>نرخ ساعتی</th><th>دانش‌آموز</th><th>امتیاز</th><th>وضعیت</th><th>اقدام</th></tr></thead>
              <tbody>
                {data.items.map((c) => (
                  <tr key={c.id}>
                    <td>{c.name}<br /><span className="muted small" dir="ltr">{c.mobile}</span></td>
                    <td>{c.specialization}</td>
                    <td>{formatCount(c.experienceYears)} سال</td>
                    <td>{formatPrice(c.hourlyRate)}</td>
                    <td>{formatCount(c.totalStudents)}</td>
                    <td>{c.averageRating > 0 ? formatCount(Number(c.averageRating.toFixed(1))) : "—"}</td>
                    <td>
                      <span className={`badge ${c.isVerified ? "badge-success" : "badge-warning"}`}>{c.isVerified ? "تأییدشده" : "در انتظار"}</span>
                      {!c.isActive ? <span className="badge badge-danger" style={{ marginInlineStart: 6 }}>غیرفعال</span> : null}
                    </td>
                    <td>
                      <div className="admin-actions">
                        {c.isVerified
                          ? <ReasonAction label="لغو تأیید" tone="ghost" onConfirm={(reason) => run(`admin/coaches/${c.id}/unverify`, { reason })} />
                          : <ReasonAction label="تأیید مربی" tone="primary" onConfirm={(reason) => run(`admin/coaches/${c.id}/verify`, { reason })} />}
                        {c.isActive
                          ? <ReasonAction label="غیرفعال‌سازی" onConfirm={(reason) => run(`admin/coaches/${c.id}/deactivate`, { reason })} />
                          : <ReasonAction label="فعال‌سازی" tone="primary" onConfirm={(reason) => run(`admin/coaches/${c.id}/activate`, { reason })} />}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
        {data && data.items.length > 0 ? <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} /> : null}
      </QueryState>
    </>
  );
}

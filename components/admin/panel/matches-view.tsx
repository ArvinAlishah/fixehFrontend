"use client";

import { Fragment, useState } from "react";
import useSWR from "swr";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { formatCount, formatDateTime, formatPrice, parseApiDateTime } from "@/lib/format";
import { MATCH_STATUS, PARTICIPANT_STATUS, type AdminMatchDetail, type AdminMatchRow, type Paged } from "@/lib/admin-panel";
import { useAdminMutation, toQuery } from "./admin-data";
import { PageHead, Pager, QueryState, ReasonAction, Toolbar } from "./admin-ui";

const PAGE_SIZE = 20;

function MatchDetail({ id }: { id: number }) {
  const run = useAdminMutation("matches");
  const { data, error, isLoading, mutate } = useSWR<AdminMatchDetail>(proxyPath(`admin/matches/${id}`), apiFetcher);

  return (
    <QueryState isLoading={isLoading} error={error} onRetry={() => void mutate()}>
      {data ? (
        <div className="admin-detail">
          <table className="admin-mini-table">
            <thead><tr><th>بازیکن</th><th>وضعیت</th><th>سهم پرداخت</th></tr></thead>
            <tbody>
              {data.participants.map((p) => (
                <tr key={p.playerProfileId}><td>{p.name}</td><td>{PARTICIPANT_STATUS[p.status] ?? p.status}</td><td>{p.shareAmount != null ? formatPrice(p.shareAmount) : "—"}</td></tr>
              ))}
            </tbody>
          </table>

          <div>
            <p className="b small">نتیجه‌ی ثبت‌شده توسط سازنده</p>
            {data.result ? (
              <p className="small">
                برنده: <strong>{data.result.winnerTeam === 1 ? "تیم A" : "تیم B"}</strong> • ست‌ها:{" "}
                <span dir="ltr">{data.result.sets.map((s) => `${s.teamA}-${s.teamB}`).join("  ")}</span>
                {data.resultVoided ? <span className="badge badge-danger" style={{ marginInlineStart: 8 }}>باطل شده</span> : null}
              </p>
            ) : <p className="muted small">نتیجه‌ای ثبت نشده است (ثبت نتیجه اختیاری است).</p>}
          </div>

          <div className="admin-actions">
            {data.row.isActive
              ? <ReasonAction label="غیرفعال‌سازی مچ" onConfirm={(reason) => run(`admin/matches/${id}/deactivate`, { reason })} />
              : <ReasonAction label="فعال‌سازی مچ" tone="primary" onConfirm={(reason) => run(`admin/matches/${id}/activate`, { reason })} />}
            {data.result ? (data.resultVoided
              ? <ReasonAction label="بازگردانی نتیجه" tone="primary" onConfirm={(reason) => run(`admin/matches/${id}/result/restore`, { reason })} />
              : <ReasonAction label="ابطال نتیجه" onConfirm={(reason) => run(`admin/matches/${id}/result/void`, { reason })} />) : null}
          </div>
        </div>
      ) : null}
    </QueryState>
  );
}

export function MatchesView() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [active, setActive] = useState("");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);

  const key = proxyPath(`admin/matches${toQuery({ status, active, q, page, pageSize: PAGE_SIZE })}`);
  const { data, error, isLoading, mutate } = useSWR<Paged<AdminMatchRow>>(key, apiFetcher);

  return (
    <>
      <PageHead title="مچ‌ها" subtitle="همه‌ی بازی‌ها، شرکت‌کنندگان و نتیجه‌ها؛ امکان غیرفعال‌سازی و ابطال نتیجه" />
      <Toolbar>
        <div className="field"><label htmlFor="m-q">جستجو</label><input id="m-q" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="عنوان، نام یا موبایل سازنده" /></div>
        <div className="field">
          <label htmlFor="m-s">وضعیت</label>
          <select id="m-s" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">همه</option>
            {Object.entries(MATCH_STATUS).map(([value, s]) => <option key={value} value={value}>{s.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="m-a">فعال بودن</label>
          <select id="m-a" value={active} onChange={(e) => { setActive(e.target.value); setPage(1); }}>
            <option value="">همه</option><option value="true">فعال</option><option value="false">غیرفعال</option>
          </select>
        </div>
      </Toolbar>

      <QueryState isLoading={isLoading} error={error} onRetry={() => void mutate()}>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>#</th><th>عنوان</th><th>سازنده</th><th>باشگاه</th><th>زمان</th><th>بازیکنان</th><th>وضعیت</th><th /></tr></thead>
            <tbody>
              {data?.items.length === 0 ? <tr><td colSpan={8} className="muted">مچی پیدا نشد.</td></tr> : null}
              {data?.items.map((m) => (
                <Fragment key={m.id}>
                  <tr data-open={openId === m.id}>
                    <td>{m.id}</td>
                    <td>{m.title ?? "—"}{m.hasResult ? <span className="badge badge-info" style={{ marginInlineStart: 6 }}>نتیجه</span> : null}</td>
                    <td>{m.creatorName}</td>
                    <td>{m.clubName ?? "—"}</td>
                    <td>{m.startAt ? formatDateTime(parseApiDateTime(m.startAt)) : "—"}</td>
                    <td>{formatCount(m.acceptedCount)} / {formatCount(m.maxPlayers)}</td>
                    <td>
                      <span className={`badge ${MATCH_STATUS[m.status]?.tone ?? ""}`}>{MATCH_STATUS[m.status]?.label ?? m.status}</span>
                      {!m.isActive ? <span className="badge badge-danger" style={{ marginInlineStart: 6 }}>غیرفعال</span> : null}
                    </td>
                    <td><button type="button" className="btn btn-ghost" aria-expanded={openId === m.id} onClick={() => setOpenId(openId === m.id ? null : m.id)}>{openId === m.id ? "بستن" : "جزئیات"}</button></td>
                  </tr>
                  {openId === m.id ? <tr><td colSpan={8} style={{ padding: 0 }}><MatchDetail id={m.id} /></td></tr> : null}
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

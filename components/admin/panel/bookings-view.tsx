"use client";

import { Fragment, useState } from "react";
import useSWR from "swr";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { formatDateTime, formatPrice, parseApiDateTime } from "@/lib/format";
import { BOOKING_STATUS, PAYMENT_MODE, PAYMENT_STATUS, type AdminBookingDetail, type AdminBookingRow, type Paged } from "@/lib/admin-panel";
import { useAdminMutation, toQuery } from "./admin-data";
import { PageHead, Pager, QueryState, ReasonAction, Toolbar } from "./admin-ui";

const PAGE_SIZE = 20;
const CANCELABLE = new Set([1, 2]);

function BookingDetail({ id }: { id: number }) {
  const run = useAdminMutation("bookings");
  const { data, error, isLoading, mutate } = useSWR<AdminBookingDetail>(proxyPath(`admin/bookings/${id}`), apiFetcher);

  return (
    <QueryState isLoading={isLoading} error={error} onRetry={() => void mutate()}>
      {data ? (
        <div className="admin-detail">
          <dl>
            <div><dt>حداقل پرداخت لازم</dt><dd>{formatPrice(data.minimumRequiredPayment)}</dd></div>
            <div><dt>مهلت پرداخت</dt><dd>{data.holdExpiresAt ? formatDateTime(parseApiDateTime(data.holdExpiresAt)) : "—"}</dd></div>
            <div><dt>زمان تأیید</dt><dd>{data.confirmedAt ? formatDateTime(parseApiDateTime(data.confirmedAt)) : "—"}</dd></div>
            <div><dt>مچ مرتبط</dt><dd>{data.matchId ? `#${data.matchId}` : "ندارد"}</dd></div>
          </dl>
          <table className="admin-mini-table">
            <thead><tr><th>مبلغ</th><th>درگاه</th><th>کد پیگیری</th><th>وضعیت</th><th>زمان</th></tr></thead>
            <tbody>
              {data.payments.length === 0 ? <tr><td colSpan={5} className="muted">پرداختی ثبت نشده است.</td></tr> : null}
              {data.payments.map((p) => (
                <tr key={p.id}>
                  <td>{formatPrice(p.amount)}</td><td>{p.gateway ?? "—"}</td><td dir="ltr">{p.trackingCode ?? "—"}</td>
                  <td>{PAYMENT_STATUS[p.status] ?? p.status}</td><td>{formatDateTime(parseApiDateTime(p.paidAt ?? p.createdAt))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {CANCELABLE.has(data.row.status) ? (
            <div className="admin-actions">
              <ReasonAction label="لغو رزرو توسط ادمین" onConfirm={(reason) => run(`admin/bookings/${id}/cancel`, { reason })} />
            </div>
          ) : null}
        </div>
      ) : null}
    </QueryState>
  );
}

export function BookingsView() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);

  const key = proxyPath(`admin/bookings${toQuery({ status, q, page, pageSize: PAGE_SIZE })}`);
  const { data, error, isLoading, mutate } = useSWR<Paged<AdminBookingRow>>(key, apiFetcher);

  return (
    <>
      <PageHead title="رزروها" subtitle="همه‌ی رزروهای سایت؛ جستجو با نام یا موبایل رزروکننده" />
      <Toolbar>
        <div className="field"><label htmlFor="b-q">جستجو</label><input id="b-q" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="نام یا موبایل" /></div>
        <div className="field">
          <label htmlFor="b-s">وضعیت</label>
          <select id="b-s" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">همه</option>
            {Object.entries(BOOKING_STATUS).map(([value, s]) => <option key={value} value={value}>{s.label}</option>)}
          </select>
        </div>
      </Toolbar>

      <QueryState isLoading={isLoading} error={error} onRetry={() => void mutate()}>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>#</th><th>باشگاه / زمین</th><th>زمان بازی</th><th>رزروکننده</th><th>مبلغ</th><th>نوع</th><th>وضعیت</th><th /></tr></thead>
            <tbody>
              {data?.items.length === 0 ? <tr><td colSpan={8} className="muted">رزروی پیدا نشد.</td></tr> : null}
              {data?.items.map((b) => (
                <Fragment key={b.id}>
                  <tr data-open={openId === b.id}>
                    <td>{b.id}</td>
                    <td>{b.clubName}<br /><span className="muted small">{b.courtName}</span></td>
                    <td>{formatDateTime(parseApiDateTime(b.startTime))}</td>
                    <td>{b.bookerName}<br /><span className="muted small" dir="ltr">{b.bookerMobile}</span></td>
                    <td>{formatPrice(b.totalPrice)}</td>
                    <td>{PAYMENT_MODE[b.paymentMode] ?? "—"}</td>
                    <td><span className={`badge ${BOOKING_STATUS[b.status]?.tone ?? ""}`}>{BOOKING_STATUS[b.status]?.label ?? b.status}</span></td>
                    <td><button type="button" className="btn btn-ghost" aria-expanded={openId === b.id} onClick={() => setOpenId(openId === b.id ? null : b.id)}>{openId === b.id ? "بستن" : "جزئیات"}</button></td>
                  </tr>
                  {openId === b.id ? <tr><td colSpan={8} style={{ padding: 0 }}><BookingDetail id={b.id} /></td></tr> : null}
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

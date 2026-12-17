"use client";

import { Fragment, useState } from "react";
import useSWR from "swr";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { errorMessage } from "@/lib/errors";
import { formatCount, formatPrice } from "@/lib/format";
import { CLUB_STATUS, type AdminClubRow, type AdminCourtRow, type Paged } from "@/lib/admin-panel";
import { useAdminMutation, toQuery } from "./admin-data";
import { PageHead, Pager, QueryState, ReasonAction, Toolbar } from "./admin-ui";
import { FeaturedToggle } from "./featured-toggle";

const PAGE_SIZE = 20;

// تأیید با یک کلیک (بدون نیاز به دلیل)
function ApproveButton({ id, label, busyLabel = "در حال تأیید…" }: { id: number; label: string; busyLabel?: string }) {
  const run = useAdminMutation("clubs");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function approve() {
    setBusy(true);
    setError(null);
    try {
      await run(`clubs/${id}/approve`, {});
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="admin-actions">
      <button type="button" className="btn btn-primary" onClick={approve} disabled={busy}>{busy ? busyLabel : label}</button>
      {error ? <span className="small admin-error" role="alert">{error}</span> : null}
    </span>
  );
}

function ClubActions({ club }: { club: AdminClubRow }) {
  const run = useAdminMutation("clubs");

  switch (club.status) {
    case 1: // پیش‌نویس: مالک هنوز برای بررسی نفرستاده
      return (
        <div className="admin-actions">
          <ApproveButton id={club.id} label="تأیید مستقیم" />
          <span className="muted small">مالک هنوز برای بررسی ارسال نکرده است</span>
        </div>
      );
    case 2: // در انتظار بررسی
      return (
        <div className="admin-actions">
          <ApproveButton id={club.id} label="تأیید باشگاه" />
          <ReasonAction label="رد کردن" onConfirm={(reason) => run(`clubs/${club.id}/reject`, { reason })} />
        </div>
      );
    case 3: // تأییدشده
      return <ReasonAction label="تعلیق باشگاه" onConfirm={(reason) => run(`clubs/${club.id}/suspend`, { reason })} />;
    case 5: // تعلیق
      return <ApproveButton id={club.id} label="رفع تعلیق" busyLabel="در حال انجام…" />;
    case 4: // ردشده
      return <span className="muted small">مالک باید اصلاح کند و دوباره ارسال کند</span>;
    default:
      return <span className="muted small">—</span>;
  }
}

function CourtList({ clubId }: { clubId: number }) {
  const run = useAdminMutation("clubs");
  const { data, error, isLoading, mutate } = useSWR<AdminCourtRow[]>(proxyPath(`admin/clubs/${clubId}/courts`), apiFetcher);

  return (
    <QueryState isLoading={isLoading} error={error} onRetry={() => void mutate()}>
      <div className="admin-detail">
        <table className="admin-mini-table">
          <thead><tr><th>زمین</th><th>نرخ ساعتی</th><th>وضعیت</th><th>اقدام</th><th>ویژه</th></tr></thead>
          <tbody>
            {data?.length === 0 ? <tr><td colSpan={5} className="muted">زمینی ثبت نشده است.</td></tr> : null}
            {data?.map((c) => (
              <tr key={c.id}>
                <td>{c.name}</td>
                <td>{formatPrice(c.hourlyRate)}</td>
                <td><span className={`badge ${c.isActive ? "badge-success" : "badge-danger"}`}>{c.isActive ? "فعال" : "غیرفعال"}</span></td>
                <td>
                  {c.isActive
                    ? <ReasonAction label="غیرفعال‌سازی زمین" onConfirm={(reason) => run(`admin/courts/${c.id}/deactivate`, { reason })} />
                    : <ReasonAction label="فعال‌سازی زمین" tone="primary" onConfirm={(reason) => run(`admin/courts/${c.id}/activate`, { reason })} />}
                </td>
                <td><FeaturedToggle kind="court" id={c.id} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted small">غیرفعال‌سازی زمینی که رزرو آینده‌ی فعال دارد ممکن نیست؛ ابتدا رزروها را از بخش رزروها لغو کنید.</p>
      </div>
    </QueryState>
  );
}

export function ClubsView() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);

  const key = proxyPath(`admin/clubs${toQuery({ status, q, page, pageSize: PAGE_SIZE })}`);
  const { data, error, isLoading, mutate } = useSWR<Paged<AdminClubRow>>(key, apiFetcher);

  return (
    <>
      <PageHead title="باشگاه‌ها و زمین‌ها" subtitle="همه‌ی باشگاه‌ها با هر وضعیت؛ تأیید، رد و تعلیق را همین‌جا با یک کلیک انجام دهید" />
      <div className="tabs" role="group" aria-label="فیلتر سریع وضعیت" style={{ marginBottom: 12 }}>
        {[["", "همه"], ["2", "در انتظار بررسی"], ["3", "تأییدشده"], ["1", "پیش‌نویس"], ["5", "تعلیق"], ["4", "ردشده"]].map(([value, label]) => (
          <button key={value} type="button" className="tab" aria-pressed={status === value} onClick={() => { setStatus(value); setPage(1); }}>{label}</button>
        ))}
      </div>
      <Toolbar>
        <div className="field"><label htmlFor="cl-q">جستجو</label><input id="cl-q" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} placeholder="نام باشگاه یا شهر" /></div>
        <div className="field">
          <label htmlFor="cl-s">وضعیت</label>
          <select id="cl-s" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">همه</option>
            {Object.entries(CLUB_STATUS).map(([value, s]) => <option key={value} value={value}>{s.label}</option>)}
          </select>
        </div>
      </Toolbar>

      <QueryState isLoading={isLoading} error={error} onRetry={() => void mutate()}>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>باشگاه</th><th>شهر</th><th>مالک</th><th>زمین فعال</th><th>وضعیت</th><th>اقدام</th><th /></tr></thead>
            <tbody>
              {data?.items.length === 0 ? <tr><td colSpan={7} className="muted">باشگاهی پیدا نشد.</td></tr> : null}
              {data?.items.map((c) => (
                <Fragment key={c.id}>
                  <tr data-open={openId === c.id}>
                    <td>{c.name}</td><td>{c.cityName}</td><td>{c.ownerName}</td><td>{formatCount(c.courtsCount)}</td>
                    <td><span className={`badge ${CLUB_STATUS[c.status]?.tone ?? ""}`}>{CLUB_STATUS[c.status]?.label ?? c.status}</span>{!c.isActive ? <span className="badge badge-danger" style={{ marginInlineStart: 6 }}>غیرفعال</span> : null}</td>
                    <td><ClubActions club={c} /></td>
                    <td><button type="button" className="btn btn-ghost" aria-expanded={openId === c.id} onClick={() => setOpenId(openId === c.id ? null : c.id)}>{openId === c.id ? "بستن" : "زمین‌ها"}</button></td>
                  </tr>
                  {openId === c.id ? <tr><td colSpan={7} style={{ padding: 0 }}><CourtList clubId={c.id} /></td></tr> : null}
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

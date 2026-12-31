"use client";

import { useState, type FormEvent } from "react";
import useSWR, { mutate } from "swr";
import { useToast } from "@/components/toast/toast-provider";
import { EmptyState } from "@/components/ui/state-views";
import { errorMessage } from "@/lib/errors";
import { apiFetcher, apiMutate, proxyPath } from "@/lib/fetcher";
import { formatDateTime, parseApiDateTime } from "@/lib/format";
import { PageHead, Pager, QueryState, Toolbar } from "./admin-ui";
import { toQuery } from "./admin-data";
import { ReviewsAdmin } from "./reviews-admin";
import "./phase2-admin.css";

// مدیریت بازخوردها و شکایات کاربران

type Paged<T> = { items: T[]; total: number; page: number; pageSize: number };

type FeedbackItem = {
  id: number;
  type: number;
  typeText: string;
  status: number;
  statusText: string;
  subject: string;
  message: string;
  adminResponse: string | null;
  createdAt: string;
  resolvedAt: string | null;
};

const PAGE_SIZE = 20;

// برچسب typeText/statusText در پاسخ ادمین انگلیسی است؛ از مقدار عددی خودمان فارسی می‌سازیم
const FEEDBACK_TYPE: Record<number, { label: string; tone: string }> = {
  1: { label: "پیشنهاد", tone: "badge-info" },
  2: { label: "گزارش خطا", tone: "badge-warning" },
  3: { label: "شکایت", tone: "badge-danger" },
};

const FEEDBACK_STATUS: Record<number, { label: string; tone: string }> = {
  1: { label: "در انتظار بررسی", tone: "badge-warning" },
  2: { label: "در حال بررسی", tone: "badge-info" },
  3: { label: "حل شد", tone: "badge-success" },
  4: { label: "بسته شد", tone: "badge-neutral" },
};

// وضعیت‌های قابل انتخاب در فرم پاسخ: 2=در حال بررسی 3=حل شد 4=بسته شد
const RESOLVE_STATUSES: { value: number; label: string }[] = [
  { value: 2, label: "در حال بررسی" },
  { value: 3, label: "حل شد" },
  { value: 4, label: "بسته شد" },
];

function ResolveForm({ item, onDone }: { item: FeedbackItem; onDone: () => void }) {
  const [status, setStatus] = useState(item.status >= 2 ? item.status : 2);
  const [response, setResponse] = useState(item.adminResponse ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiMutate(`admin/feedback/${item.id}/resolve`, {
        status,
        response: response.trim() === "" ? null : response.trim(),
      });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="admin-reject-form" onSubmit={submit} noValidate>
      <div className="admin-row-actions">
        <div className="field">
          <label htmlFor={`fb-status-${item.id}`}>وضعیت</label>
          <select id={`fb-status-${item.id}`} value={status} onChange={(e) => setStatus(Number(e.target.value))}>
            {RESOLVE_STATUSES.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="field">
        <label htmlFor={`fb-response-${item.id}`}>پاسخ (به‌صورت اعلان به کاربر می‌رسد)</label>
        <textarea
          id={`fb-response-${item.id}`}
          className="admin-textarea"
          rows={3}
          maxLength={4000}
          value={response}
          onChange={(e) => setResponse(e.target.value)}
        />
      </div>
      {error ? <span className="small admin-error" role="alert">{error}</span> : null}
      <div className="admin-row-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "در حال ثبت…" : "ثبت پاسخ"}
        </button>
      </div>
    </form>
  );
}

export function FeedbackAdmin() {
  const [tab, setTab] = useState<"feedback" | "reviews">("feedback");
  return (
    <div className="p2-admin">
      <PageHead title="بازخوردها و نظرات" subtitle="پاسخ به بازخورد کاربران و بررسی نظرهای ثبت‌شده برای باشگاه‌ها و زمین‌ها" />
      <div className="p2-tabs" role="tablist" aria-label="بخش‌های بازخورد و نظرات">
        <button
          type="button"
          role="tab"
          className="p2-tab"
          aria-selected={tab === "feedback"}
          aria-controls="feedback-panel"
          id="feedback-tab"
          onClick={() => setTab("feedback")}
        >
          بازخوردها و شکایات
        </button>
        <button
          type="button"
          role="tab"
          className="p2-tab"
          aria-selected={tab === "reviews"}
          aria-controls="reviews-panel"
          id="reviews-tab"
          onClick={() => setTab("reviews")}
        >
          نظرات و امتیازها
        </button>
      </div>
      {tab === "feedback" ? (
        <div role="tabpanel" id="feedback-panel" aria-labelledby="feedback-tab">
          <FeedbackPanel />
        </div>
      ) : (
        <div role="tabpanel" id="reviews-panel" aria-labelledby="reviews-tab">
          <ReviewsAdmin />
        </div>
      )}
    </div>
  );
}

function FeedbackPanel() {
  const toast = useToast();
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<number | null>(null);

  const key = proxyPath(`admin/feedback${toQuery({ status, type, page, pageSize: PAGE_SIZE })}`);
  const { data, error, isLoading, mutate: reload } = useSWR<Paged<FeedbackItem>>(key, apiFetcher);
  const hasFilters = status !== "" || type !== "" || page > 1;

  function refresh() {
    return mutate(key);
  }

  function clearFilters() {
    setStatus("");
    setType("");
    setPage(1);
  }

  return (
    <>
      <Toolbar>
        <div className="field">
          <label htmlFor="fb-filter-type">نوع</label>
          <select id="fb-filter-type" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}>
            <option value="">همه</option>
            <option value="1">پیشنهاد</option>
            <option value="2">گزارش خطا</option>
            <option value="3">شکایت</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="fb-filter-status">وضعیت</label>
          <select id="fb-filter-status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">همه</option>
            <option value="1">در انتظار بررسی</option>
            <option value="2">در حال بررسی</option>
            <option value="3">حل شد</option>
            <option value="4">بسته شد</option>
          </select>
        </div>
      </Toolbar>

      <QueryState isLoading={isLoading} error={error} onRetry={() => void reload()}>
        {data && data.items.length === 0 ? (
          <EmptyState
            title={hasFilters ? "بازخوردی با این فیلترها پیدا نشد" : "هنوز بازخوردی ثبت نشده است"}
            description={
              hasFilters
                ? "فیلترها را تغییر دهید یا بعداً دوباره سر بزنید."
                : "بازخوردهای کاربران پس از ارسال در این فهرست نمایش داده می‌شوند."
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
          <ul className="admin-list">
            {data.items.map((item) => {
              const typeMeta = FEEDBACK_TYPE[item.type] ?? { label: item.typeText, tone: "badge-neutral" };
              const statusMeta = FEEDBACK_STATUS[item.status] ?? { label: item.statusText, tone: "badge-neutral" };
              return (
                <li key={item.id} className="admin-row">
                  <div className="admin-row-main">
                    <div className="admin-row-actions">
                      <h2 className="admin-row-title">{item.subject}</h2>
                      <span className={`badge ${typeMeta.tone}`}>{typeMeta.label}</span>
                      <span className={`badge ${statusMeta.tone}`}>{statusMeta.label}</span>
                    </div>
                    <p className="admin-row-meta">{formatDateTime(parseApiDateTime(item.createdAt))}</p>
                    <p className="admin-row-meta" style={{ whiteSpace: "pre-wrap" }}>{item.message}</p>
                    {item.adminResponse ? (
                      <p className="admin-row-meta">
                        <strong>پاسخ قبلی:</strong> {item.adminResponse}
                      </p>
                    ) : null}
                    {item.resolvedAt ? (
                      <p className="admin-row-meta">زمان بستن: {formatDateTime(parseApiDateTime(item.resolvedAt))}</p>
                    ) : null}
                  </div>

                  <div className="admin-row-actions" style={{ flexDirection: "column", alignItems: "stretch" }}>
                    {openId === item.id ? (
                      <ResolveForm
                        item={item}
                        onDone={() => {
                          setOpenId(null);
                          toast.success("پاسخ ثبت شد.");
                          void refresh();
                        }}
                      />
                    ) : (
                      <button type="button" className="btn btn-ghost" onClick={() => setOpenId(item.id)}>
                        پاسخ / تغییر وضعیت
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}
        {data && data.items.length > 0 ? <Pager page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} /> : null}
      </QueryState>
    </>
  );
}

"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { Icon } from "@/components/shell/icons";
import type { IconName } from "@/components/shell/nav-config";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { errorMessage } from "@/lib/errors";
import { formatCount, formatPrice } from "@/lib/format";
import type {
  AdminDashboardOverview,
  AdminPendingAction,
  AdminRecentActivity,
} from "@/lib/admin-panel";
import "./admin-dashboard.css";

const PERIODS = [
  { days: 7, label: "۷ روز" },
  { days: 30, label: "۳۰ روز" },
  { days: 90, label: "۹۰ روز" },
];

type MetricKey = "users" | "bookings" | "revenue";

const METRICS: { key: MetricKey; label: string }[] = [
  { key: "users", label: "ثبت‌نام کاربران" },
  { key: "bookings", label: "رزروها" },
  { key: "revenue", label: "گردش مالی رزرو" },
];

const numberFmt = new Intl.NumberFormat("fa-IR");
const dateTimeFmt = new Intl.DateTimeFormat("fa-IR", {
  timeZone: "Asia/Tehran",
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const shortDateFmt = new Intl.DateTimeFormat("fa-IR", {
  timeZone: "UTC",
  month: "short",
  day: "numeric",
});
const relativeTimeFmt = new Intl.RelativeTimeFormat("fa-IR", { numeric: "auto" });

function formatTrendDate(value: string): string {
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? value : shortDateFmt.format(parsed);
}

function relativeTime(value: string): string {
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return "";
  const diffMinutes = Math.round((time - Date.now()) / 60000);
  if (Math.abs(diffMinutes) < 60) return relativeTimeFmt.format(diffMinutes, "minute");
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) return relativeTimeFmt.format(diffHours, "hour");
  return relativeTimeFmt.format(Math.round(diffHours / 24), "day");
}

const ACTIVITY_ICON: Record<string, IconName> = {
  user: "user",
  booking: "calendar",
  club: "store",
  withdrawal: "wallet",
  admin: "shield",
};

function PendingActionCard({ action }: { action: AdminPendingAction }) {
  const urgent = action.priority === "high";
  return (
    <Link
      href={action.href}
      className="adm-pending-card"
      data-urgent={urgent ? "true" : "false"}
    >
      <div className="adm-pending-top">
        <span className="adm-priority" data-urgent={urgent ? "true" : "false"}>
          {urgent ? "اولویت بالا" : "نیازمند بررسی"}
        </span>
        <span className="adm-pending-count">{formatCount(action.count)}</span>
      </div>
      <h3>{action.title}</h3>
      <p>{action.description}</p>
      <div className="adm-pending-foot">
        <span className="adm-pending-status">
          در انتظار بررسی
          {action.oldestAt ? ` · قدیمی‌ترین ${relativeTime(action.oldestAt)}` : ""}
        </span>
        <span className="adm-pending-link">
          بررسی
          <span aria-hidden="true">←</span>
        </span>
      </div>
    </Link>
  );
}

function KpiGroup({
  title,
  icon,
  items,
}: {
  title: string;
  icon: IconName;
  items: { label: string; value: string; hint?: string; tone?: "warn" | "danger" }[];
}) {
  return (
    <article className="adm-kpi-card">
      <header className="adm-kpi-head">
        <span>{title}</span>
        <span className="adm-kpi-icon"><Icon name={icon} size={17} /></span>
      </header>
      <dl className="adm-kpi-list">
        {items.map((item) => (
          <div key={item.label} className="adm-kpi-row">
            <dt>
              {item.label}
              {item.hint ? <small>{item.hint}</small> : null}
            </dt>
            <dd data-tone={item.tone ?? "default"}>{item.value}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}

function TrendChart({
  data,
  metric,
}: {
  data: AdminDashboardOverview;
  metric: MetricKey;
}) {
  const values = data.trends.map((point) =>
    metric === "users" ? point.newUsers : metric === "bookings" ? point.bookings : point.bookingRevenue,
  );
  const total = values.reduce((sum, value) => sum + value, 0);
  const max = Math.max(...values, 1);
  const width = 640;
  const height = 190;
  const padX = 16;
  const padY = 18;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const points = values.map((value, index) => {
    const x = values.length > 1 ? padX + (index * innerW) / (values.length - 1) : width / 2;
    const y = height - padY - (value / max) * innerH;
    return { x, y };
  });
  const linePath = points
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(" ");
  const areaPath = points.length > 0
    ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${height - padY} L ${points[0].x.toFixed(1)} ${height - padY} Z`
    : "";

  if (!data.trends.length || total === 0) {
    return (
      <div className="adm-chart-empty">
        <Icon name="activity" size={22} />
        <p>در بازه انتخاب‌شده داده‌ای برای این شاخص ثبت نشده است.</p>
      </div>
    );
  }

  return (
    <div className="adm-chart-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`نمودار ${METRICS.find((m) => m.key === metric)?.label} در ${data.periodDays} روز گذشته`}
        className="adm-chart"
      >
        {[0.25, 0.5, 0.75, 1].map((ratio) => (
          <line
            key={ratio}
            x1={padX}
            x2={width - padX}
            y1={height - padY - innerH * ratio}
            y2={height - padY - innerH * ratio}
            className="adm-chart-grid"
          />
        ))}
        <path d={areaPath} className="adm-chart-area" />
        <path d={linePath} className="adm-chart-line" />
        {points.length <= 31
          ? points.map((point, index) => (
              <circle
                key={data.trends[index].date}
                cx={point.x}
                cy={point.y}
                r={2.6}
                className="adm-chart-dot"
              />
            ))
          : null}
      </svg>
      <div className="adm-chart-axis" aria-hidden="true">
        <span>{formatTrendDate(data.trends[0].date)}</span>
        <span>{formatTrendDate(data.trends[Math.floor(data.trends.length / 2)].date)}</span>
        <span>{formatTrendDate(data.trends[data.trends.length - 1].date)}</span>
        <span>حداکثر: {metric === "revenue" ? formatPrice(max) : formatCount(max)}</span>
      </div>
      <details className="adm-chart-table">
        <summary>نمایش اعداد روزانه</summary>
        <div className="adm-table-scroll">
          <table>
            <thead>
              <tr><th>تاریخ</th><th>مقدار</th></tr>
            </thead>
            <tbody>
              {data.trends.map((point, index) => (
                <tr key={point.date}>
                  <td>{formatTrendDate(point.date)}</td>
                  <td>{metric === "revenue" ? formatPrice(values[index]) : formatCount(values[index])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

function ActivityRow({ activity }: { activity: AdminRecentActivity }) {
  return (
    <li>
      <Link href={activity.href} className="adm-activity-row">
        <span className="adm-activity-icon"><Icon name={ACTIVITY_ICON[activity.kind] ?? "clock"} size={17} /></span>
        <span className="adm-activity-text">
          <strong>{activity.title}</strong>
          <small>{activity.subtitle}</small>
        </span>
        <span className="adm-activity-meta">
          <span className="adm-status-badge" data-tone={activity.status}>{activity.statusLabel}</span>
          <time dateTime={activity.occurredAt} title={dateTimeFmt.format(new Date(activity.occurredAt))}>
            {relativeTime(activity.occurredAt)}
          </time>
        </span>
      </Link>
    </li>
  );
}

function DashboardSkeleton() {
  return (
    <div className="adm-dash" aria-busy="true" aria-label="در حال بارگذاری داشبورد">
      <div className="adm-skeleton adm-skeleton-head" />
      <div className="adm-skeleton adm-skeleton-panel" />
      <div className="adm-kpi-grid">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="adm-skeleton adm-skeleton-card" />
        ))}
      </div>
      <div className="adm-dash-split">
        <div className="adm-skeleton adm-skeleton-chart" />
        <div className="adm-skeleton adm-skeleton-chart" />
      </div>
    </div>
  );
}

export function DashboardView() {
  const [days, setDays] = useState(30);
  const [metric, setMetric] = useState<MetricKey>("bookings");
  const key = proxyPath(`admin/dashboard/overview?days=${days}`);
  const { data, error, isLoading, isValidating, mutate } = useSWR<AdminDashboardOverview>(
    key,
    apiFetcher,
    { keepPreviousData: true, refreshInterval: 60_000, revalidateOnFocus: false },
  );

  const totalPending = useMemo(
    () => data?.pendingActions.reduce((sum, action) => sum + action.count, 0) ?? 0,
    [data],
  );
  const trendTotal = useMemo(() => {
    if (!data) return 0;
    return data.trends.reduce(
      (sum, point) =>
        sum + (metric === "users" ? point.newUsers : metric === "bookings" ? point.bookings : point.bookingRevenue),
      0,
    );
  }, [data, metric]);

  if (isLoading && !data) return <DashboardSkeleton />;

  if (error && !data) {
    return (
      <div className="adm-dash">
        <div className="adm-error-panel" role="alert">
          <span className="adm-error-icon"><Icon name="shield" size={22} /></span>
          <h1>دریافت اطلاعات داشبورد ممکن نشد</h1>
          <p>{errorMessage(error)}</p>
          <button type="button" className="btn btn-primary" onClick={() => void mutate()}>
            تلاش دوباره
          </button>
        </div>
      </div>
    );
  }

  if (!data) return <DashboardSkeleton />;

  const periodLabel = PERIODS.find((period) => period.days === data.periodDays)?.label ?? `${formatCount(data.periodDays)} روز`;
  const pendingClubsHint = data.clubs.pending > 0 ? `${formatCount(data.clubs.pending)} در انتظار` : undefined;
  const failedWithdrawalsHint = data.finance.failedWithdrawalsCount > 0
    ? `${formatCount(data.finance.failedWithdrawalsCount)} ناموفق`
    : undefined;
  const pendingWithdrawalsHint = data.finance.pendingWithdrawalsCount > 0
    ? `${formatCount(data.finance.pendingWithdrawalsCount)} در انتظار · ${formatPrice(data.finance.pendingWithdrawalsAmount)}${failedWithdrawalsHint ? ` · ${failedWithdrawalsHint}` : ""}`
    : failedWithdrawalsHint ?? "موردی در انتظار نیست";

  return (
    <div className="adm-dash">
      <header className="adm-dash-head">
        <div className="adm-dash-title">
          <p className="adm-eyebrow">پنل مدیریت فیکسه</p>
          <h1>داشبورد مدیریت</h1>
          <p className="adm-dash-summary">
            {totalPending > 0
              ? `امروز فقط ${numberFmt.format(totalPending)} مورد منتظر شماست`
              : "همه موارد نیازمند بررسی رسیدگی شده‌اند"}
            <span aria-hidden="true"> · </span>
            <span>آخرین به‌روزرسانی: {dateTimeFmt.format(new Date(data.lastUpdatedAt))}</span>
          </p>
        </div>
        <div className="adm-dash-actions">
          <Link href="/profile" className="adm-account-chip" aria-label="حساب مدیر">
            <span className="adm-account-avatar" aria-hidden="true"><Icon name="user" size={16} /></span>
            <span>
              <strong>حساب مدیر</strong>
              <small>نقش مدیریتی فعال</small>
            </span>
          </Link>
          <Link href="/notifications" className="adm-icon-action" aria-label="اعلان‌ها" title="اعلان‌ها">
            <Icon name="bell" size={18} />
          </Link>
          <button
            type="button"
            className="adm-icon-action"
            onClick={() => void mutate()}
            disabled={isValidating}
            aria-label="به‌روزرسانی اطلاعات داشبورد"
            title="به‌روزرسانی"
          >
            <Icon name="activity" size={18} />
          </button>
        </div>
      </header>

      {error ? (
        <div className="adm-inline-error" role="alert">
          <span className="adm-inline-error-text"><Icon name="shield" size={16} /> {errorMessage(error)}</span>
          <button type="button" className="adm-inline-retry" onClick={() => void mutate()} disabled={isValidating}>
            {isValidating ? "در حال تلاش…" : "تلاش دوباره"}
          </button>
        </div>
      ) : null}

      <div className="adm-toolbar" role="group" aria-label="بازه زمانی داشبورد">
        {PERIODS.map((period) => (
          <button
            key={period.days}
            type="button"
            className="adm-period-btn"
            aria-pressed={data.periodDays === period.days}
            onClick={() => setDays(period.days)}
          >
            {period.label}
          </button>
        ))}
        <span className="adm-toolbar-note">{isValidating ? "در حال به‌روزرسانی…" : `بازه فعال: ${periodLabel}`}</span>
      </div>

      <section className="adm-panel adm-panel-pending" aria-labelledby="pending-title">
        <div className="adm-panel-head">
          <div>
            <h2 id="pending-title">نیازمند اقدام</h2>
            <p>مواردی که برای پیش رفتن کار، منتظر تصمیم مدیر هستند.</p>
          </div>
          {totalPending > 0 ? <span className="adm-count-pill">{formatCount(totalPending)} مورد</span> : null}
        </div>
        {data.pendingActions.length === 0 ? (
          <div className="adm-empty">
            <span className="adm-empty-icon"><Icon name="check" size={22} /></span>
            <strong>صف بررسی خالی است</strong>
            <p>هیچ درخواست یا مورد خطایی در انتظار اقدام نیست. وضعیت کلی از بخش شاخص‌ها در دسترس است.</p>
          </div>
        ) : (
          <div className="adm-pending-grid">
            {data.pendingActions.map((action) => (
              <PendingActionCard key={action.key} action={action} />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="kpi-title">
        <div className="adm-section-head">
          <h2 id="kpi-title">شاخص‌های کلیدی کسب‌وکار</h2>
          <p>اعداد از API داشبورد و داده واقعی بک‌اند محاسبه می‌شوند.</p>
        </div>
        <div className="adm-kpi-grid">
          <KpiGroup
            title="کاربران"
            icon="users"
            items={[
              { label: "کل کاربران", value: formatCount(data.users.total) },
              { label: "کاربران فعال", value: formatCount(data.users.active) },
              { label: "کاربران جدید", hint: periodLabel, value: formatCount(data.users.newInPeriod) },
            ]}
          />
          <KpiGroup
            title="باشگاه‌ها"
            icon="store"
            items={[
              { label: "کل باشگاه‌ها", value: formatCount(data.clubs.total) },
              { label: "تأییدشده", value: formatCount(data.clubs.approved), hint: pendingClubsHint },
              { label: "تعلیق‌شده", value: formatCount(data.clubs.suspended), tone: data.clubs.suspended > 0 ? "warn" : undefined },
            ]}
          />
          <KpiGroup
            title="رزروها"
            icon="calendar"
            items={[
              { label: "رزروهای امروز", hint: "به وقت تهران", value: formatCount(data.bookings.today) },
              { label: "رزروهای بازه", hint: periodLabel, value: formatCount(data.bookings.inPeriod) },
              { label: "رزروهای لغوشده", hint: periodLabel, value: formatCount(data.bookings.cancelledInPeriod), tone: data.bookings.cancelledInPeriod > 0 ? "warn" : undefined },
            ]}
          />
          <KpiGroup
            title="مالی"
            icon="wallet"
            items={[
              { label: "گردش مالی رزروها", hint: `${periodLabel} · رزروهای تأییدشده`, value: formatPrice(data.finance.bookingRevenue) },
              { label: "سفارش‌ها", hint: `${periodLabel} · ${formatPrice(data.finance.ordersRevenue)} پرداخت‌شده`, value: formatCount(data.finance.ordersCount) },
              { label: "درخواست‌های برداشت", hint: pendingWithdrawalsHint, value: formatCount(data.finance.withdrawalRequestsInPeriod), tone: data.finance.failedWithdrawalsCount > 0 ? "danger" : undefined },
              ...(data.finance.failedWithdrawalsCount > 0
                ? [{ label: "برداشت‌های ناموفق", hint: periodLabel, value: formatCount(data.finance.failedWithdrawalsCount), tone: "danger" as const }]
                : []),
            ]}
          />
          <KpiGroup
            title="فعالیت ورزشی"
            icon="trophy"
            items={[
              { label: "مچ‌های فعال", value: formatCount(data.matches.active) },
              { label: "مچ‌های تکمیل‌شده", value: formatCount(data.matches.completed) },
              { label: "تورنمنت‌های فعال", value: formatCount(data.tournaments.active) },
            ]}
          />
        </div>
      </section>

      <div className="adm-dash-split">
        <section className="adm-panel" aria-labelledby="trend-title">
          <div className="adm-panel-head">
            <div>
              <h2 id="trend-title">تحلیل روند</h2>
              <p>عملکرد {periodLabel} گذشته بر اساس تاریخ تهران.</p>
            </div>
            <span className="adm-trend-total">
              مجموع: {metric === "revenue" ? formatPrice(trendTotal) : formatCount(trendTotal)}
            </span>
          </div>
          <div className="adm-metric-tabs" role="tablist" aria-label="شاخص نمودار">
            {METRICS.map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={metric === item.key}
                className="adm-metric-tab"
                onClick={() => setMetric(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <TrendChart data={data} metric={metric} />
        </section>

        <section className="adm-panel" aria-labelledby="activity-title">
          <div className="adm-panel-head">
            <div>
              <h2 id="activity-title">فعالیت‌های اخیر</h2>
              <p>آخرین رویدادهای واقعی ثبت‌شده در سیستم.</p>
            </div>
          </div>
          {data.recentActivities.length === 0 ? (
            <div className="adm-empty adm-empty-compact">
              <strong>هنوز فعالیتی ثبت نشده است</strong>
              <p>با ثبت‌نام کاربر یا ایجاد رزرو، رویدادها اینجا نمایش داده می‌شوند.</p>
            </div>
          ) : (
            <ul className="adm-activity-list">
              {data.recentActivities.map((activity) => (
                <ActivityRow key={activity.id} activity={activity} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

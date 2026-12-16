"use client";

import Link from "next/link";
import { ClubStatusBadge } from "@/components/panel/club-status-badge";
import { Notice } from "@/components/notice";
import { errorMessage } from "@/lib/errors";
import { formatCount, formatPrice, formatRating } from "@/lib/format";
import { useOwnerDashboard } from "@/lib/owner-hooks";

export function DashboardOverview() {
  const { data, error, isLoading } = useOwnerDashboard();

  if (isLoading) return <p className="muted" role="status">در حال دریافت اطلاعات…</p>;
  if (error) return <Notice tone="error">{errorMessage(error)}</Notice>;
  if (!data) return null;

  if (data.clubId === null) {
    return (
      <div className="empty-state stack-sm">
        <h2 className="h4">هنوز باشگاهی ثبت نکرده‌اید</h2>
        <p className="muted">اطلاعات باشگاه خود را ثبت کنید تا پس از تأیید مدیریت، در سایت نمایش داده شود.</p>
        <div>
          <Link className="btn btn-primary" href="/panel/club">
            ثبت باشگاه
          </Link>
        </div>
      </div>
    );
  }

  const stats = [
    { label: "رزروهای امروز", value: formatCount(data.todayBookings) },
    { label: "رزروهای ۷ روز آینده", value: formatCount(data.next7DaysBookings) },
    { label: "پرداخت‌های در انتظار", value: formatCount(data.pendingPayments) },
    { label: "تعداد زمین‌ها", value: formatCount(data.courtsCount) },
    { label: "درآمد این ماه", value: formatPrice(data.monthRevenue) },
    { label: "کارمزد این ماه", value: formatPrice(data.monthCommission) },
    { label: "خالص دریافتی این ماه", value: formatPrice(data.monthNet) },
    {
      label: "امتیاز باشگاه",
      value:
        data.ratingCount > 0
          ? `${formatRating(data.averageRating)} (${formatCount(data.ratingCount)} نظر)`
          : "بدون امتیاز",
    },
    { label: "مسابقات فعال", value: formatCount(data.activeMatchesAtClub) },
    { label: "تورنمنت‌های پیش‌رو", value: formatCount(data.upcomingTournaments) },
  ];

  return (
    <div className="stack">
      <div className="panel-head">
        <div className="stack-sm">
          <h2 className="h3">{data.clubName}</h2>
          <ClubStatusBadge status={data.clubStatus} />
        </div>
        <Link className="btn btn-ghost" href="/panel/bookings">
          مشاهده رزروها
        </Link>
      </div>

      <ul className="stat-grid">
        {stats.map((stat) => (
          <li key={stat.label} className="stat-card">
            <span className="stat-label">{stat.label}</span>
            <span className="stat-value">{stat.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

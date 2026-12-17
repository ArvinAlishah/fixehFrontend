"use client";

import Link from "next/link";
import useSWR from "swr";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { formatCount, formatPrice } from "@/lib/format";
import type { AdminDashboard } from "@/lib/admin-panel";
import { PageHead, QueryState, StatCard } from "./admin-ui";

export function DashboardView() {
  const { data, error, isLoading, mutate } = useSWR<AdminDashboard>(proxyPath("admin/dashboard"), apiFetcher, { refreshInterval: 60_000 });

  return (
    <>
      <PageHead title="داشبورد مدیریت" subtitle={<>نمای کلی سایت؛ هر <span dir="ltr">۶۰</span> ثانیه خودکار به‌روز می‌شود</>} />
      <QueryState isLoading={isLoading} error={error} onRetry={() => void mutate()}>
        {data ? (
          <>
            <h2 className="h4">نیازمند اقدام شما</h2>
            <div className="admin-stats">
              <Link href="/admin/requests"><StatCard label="باشگاه در انتظار بررسی" value={formatCount(data.clubsPending)} tone={data.clubsPending > 0 ? "warn" : undefined} /></Link>
              <Link href="/admin/requests"><StatCard label="آگهی در صف بررسی" value={formatCount(data.listingsPending)} tone={data.listingsPending > 0 ? "warn" : undefined} /></Link>
              <Link href="/admin/coaches?verified=false"><StatCard label="مربی در انتظار تأیید" value={formatCount(data.coachesPending)} tone={data.coachesPending > 0 ? "warn" : undefined} /></Link>
              <StatCard label="درخواست برداشت" value={formatCount(data.withdrawalsPending)} tone={data.withdrawalsPending > 0 ? "warn" : undefined} hint="در انتظار بررسی مالی" />
            </div>

            <h2 className="h4">کاربران و باشگاه‌ها</h2>
            <div className="admin-stats">
              <StatCard label="کل کاربران" value={formatCount(data.usersTotal)} hint={`${formatCount(data.usersActive)} فعال`} />
              <StatCard label="ورود در ۳۰ روز اخیر" value={formatCount(data.usersActive30d)} />
              <StatCard label="باشگاه تأییدشده" value={formatCount(data.clubsApproved)} hint={`${formatCount(data.clubsSuspended)} تعلیق`} />
            </div>

            <h2 className="h4">رزرو و بازی</h2>
            <div className="admin-stats">
              <StatCard label="رزرو امروز" value={formatCount(data.bookingsToday)} />
              <StatCard label="رزرو ۳۰ روز اخیر" value={formatCount(data.bookings30d)} />
              <StatCard label="گردش رزرو ۳۰ روز" value={formatPrice(data.revenue30d)} hint="رزروهای تأییدشده و انجام‌شده" />
              <StatCard label="مچ باز" value={formatCount(data.matchesOpen)} />
              <StatCard label="مچ پایان‌یافته (۳۰ روز)" value={formatCount(data.matchesCompleted30d)} />
            </div>
          </>
        ) : null}
      </QueryState>
    </>
  );
}

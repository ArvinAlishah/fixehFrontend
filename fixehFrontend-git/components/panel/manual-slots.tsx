"use client";

import useSWR from "swr";
import { Notice } from "@/components/notice";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { useOwnerDashboard } from "@/lib/owner-hooks";
import { CourtDailySchedule } from "./court-daily-schedule";

export function ManualSlots() {
  const { data: dashboard, error: dashboardError } = useOwnerDashboard();
  const { data: courts, error } = useSWR<{ id: number; name: string }[]>(
    dashboard?.clubId ? proxyPath(`clubs/${dashboard.clubId}/courts`) : null,
    apiFetcher,
  );

  if (dashboardError || error) return <Notice tone="error">فهرست زمین‌ها دریافت نشد. دوباره تلاش کنید.</Notice>;
  if (dashboard && !dashboard.clubId) return <Notice>ابتدا باشگاه خود را ثبت کنید.</Notice>;
  if (!courts) return <p className="muted" role="status">در حال دریافت زمین‌ها…</p>;
  if (courts.length === 0) return <Notice>ابتدا یک زمین اضافه کنید.</Notice>;

  return <CourtDailySchedule courts={courts.map((court) => ({ courtId: court.id, courtName: court.name }))} />;
}

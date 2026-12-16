"use client";

import { useState } from "react";
import useSWR from "swr";
import { Notice } from "@/components/notice";
import { TournamentManager } from "@/components/panel/tournament-manager";
import { PageHead } from "@/components/admin/panel/admin-ui";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { errorMessage } from "@/lib/errors";
import { CLUB_STATUS, type AdminClubRow, type Paged } from "@/lib/admin-panel";

// انتخاب باشگاه و سپس مدیریت تورنمنت‌های همان باشگاه
function AdminClubPicker({ clubId, onSelect }: { clubId: number | null; onSelect: (clubId: number) => void }) {
  const { data, error, isLoading } = useSWR<Paged<AdminClubRow>>(
    proxyPath("admin/clubs?pageSize=100"),
    apiFetcher,
  );

  if (error) return <Notice tone="error">{errorMessage(error)}</Notice>;
  if (isLoading) return <p className="muted" role="status">در حال دریافت باشگاه‌ها…</p>;
  if (data && data.items.length === 0) return <Notice>هنوز باشگاهی ثبت نشده است.</Notice>;

  return (
    <div className="admin-filters">
      <div className="field" style={{ minWidth: 280 }}>
        <label htmlFor="tournament-admin-club">باشگاه</label>
        <select
          id="tournament-admin-club"
          value={clubId ?? ""}
          onChange={(event) => onSelect(Number(event.target.value))}
        >
          <option value="">انتخاب باشگاه</option>
          {data?.items.map((club) => (
            <option key={club.id} value={club.id}>
              {club.name} — {club.cityName} ({CLUB_STATUS[club.status]?.label ?? "نامشخص"})
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export default function AdminTournamentsPage() {
  const [clubId, setClubId] = useState<number | null>(null);

  return (
    <>
      <PageHead title="تورنمنت‌ها" subtitle="ابتدا باشگاه را انتخاب کنید؛ سپس تورنمنت‌های آن را بسازید و مدیریت کنید" />
      <AdminClubPicker clubId={clubId} onSelect={setClubId} />
      {clubId === null ? (
        <Notice>برای مدیریت تورنمنت‌ها، یک باشگاه انتخاب کنید.</Notice>
      ) : (
        <TournamentManager clubId={clubId} />
      )}
    </>
  );
}

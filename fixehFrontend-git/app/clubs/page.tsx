import type { Metadata } from "next";
import { ClubSearch } from "@/components/club-search";

export const metadata: Metadata = {
  title: "باشگاه‌های پدل",
  description: "فهرست باشگاه‌های پدل تأییدشده با امکان جستجو بر اساس نام، شهر و امتیاز.",
};

export default async function ClubsPage({ searchParams }: { searchParams: Promise<{ matchId?: string }> }) {
  const query = await searchParams;
  const matchId = query.matchId && /^\d+$/.test(query.matchId) ? query.matchId : undefined;
  return (
    <div className="container">
      <header className="page-header">
        <h1>باشگاه‌های پدل</h1>
        <p className="muted">باشگاه مورد نظرتان را جستجو کنید و زمین خالی را رزرو کنید.</p>
      </header>
      {matchId ? <p className="notice notice-info">برای ادامه بازی، باشگاه را انتخاب کن؛ بعد از انتخاب زمین به صفحه بازی برمی‌گردی.</p> : null}
      <ClubSearch matchId={matchId} />
    </div>
  );
}

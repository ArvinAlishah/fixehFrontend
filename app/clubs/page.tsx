import type { Metadata } from "next";
import { ClubSearch } from "@/components/club-search";

export const metadata: Metadata = {
  title: "باشگاه‌های پدل",
  description: "فهرست باشگاه‌های پدل تأییدشده با امکان جستجو بر اساس نام، شهر و امتیاز.",
};

export default function ClubsPage() {
  return (
    <div className="container">
      <header className="page-header">
        <h1>باشگاه‌های پدل</h1>
        <p className="muted">باشگاه مورد نظرتان را جستجو کنید و زمین خالی را رزرو کنید.</p>
      </header>
      <ClubSearch />
    </div>
  );
}

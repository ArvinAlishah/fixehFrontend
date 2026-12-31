import type { Metadata } from "next";
import { TournamentList } from "@/components/tournaments/tournament-list";

export const metadata: Metadata = {
  title: "تورنمنت‌های پدل",
  description: "تورنمنت‌های جاری و پیش‌روی پدل را ببینید و با هم‌تیمی خود ثبت‌نام کنید.",
};

export default function TournamentsPage() {
  return (
    <div className="container stack-xl">
      <header className="stack-sm">
        <p className="eyebrow">تورنمنت‌ها</p>
        <h1>تورنمنت‌های پدل</h1>
        <p className="muted">
          تورنمنت‌های حذفی و لیگی سراسر کشور؛ با یک هم‌تیمی ثبت‌نام کنید و تا فینال پیش بروید.
        </p>
      </header>
      <TournamentList />
    </div>
  );
}

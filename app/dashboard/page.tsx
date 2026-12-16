import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PlayerDashboard } from "@/components/player/player-dashboard";
import { isSignedIn } from "@/lib/session";

export const metadata: Metadata = {
  title: "پیشخوان کاربری",
};

export default async function DashboardPage() {
  if (!(await isSignedIn())) redirect("/login?next=/dashboard");

  return (
    <div className="container">
      <header className="page-header">
        <h1>پیشخوان کاربری</h1>
        <p className="muted">خلاصه رزروها، سانس پیش‌رو و وضعیت پرداخت‌های خود را از همین صفحه ببینید.</p>
      </header>
      <PlayerDashboard />
    </div>
  );
}

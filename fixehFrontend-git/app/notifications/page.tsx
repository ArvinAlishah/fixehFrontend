import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { NotificationPreferences } from "@/components/notifications/notification-preferences";
import { NotificationsView } from "@/components/notifications/notifications-view";
import { isSignedIn } from "@/lib/session";

export const metadata: Metadata = {
  title: "اعلان‌ها",
  description: "اعلان‌های درون‌برنامه‌ای و تنظیمات دریافت آنها.",
  robots: { index: false },
};

export default async function NotificationsPage() {
  if (!(await isSignedIn())) redirect("/login?next=/notifications");

  return (
    <div className="container stack-xl">
      <header className="page-header">
        <h1 id="notifications-title">اعلان‌ها</h1>
        <p className="muted">یادآوری رزروها، دعوت به بازی، پاسخ بازخوردها و سایر رویدادها.</p>
      </header>
      <NotificationsView />
      <NotificationPreferences />
    </div>
  );
}

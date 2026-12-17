import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CoachProfileCard } from "@/components/coaches/coach-profile-card";
import { PasswordChangeForm } from "@/components/profile/password-change-form";
import { PlayerStatsCard } from "@/components/profile/player-stats-card";
import { LogoutButton } from "@/components/logout-button";
import { ProfileForm } from "@/components/profile/profile-form";
import { ServicesHub } from "@/components/shell/services-hub";
import { SERVICES_NAV } from "@/components/shell/nav-config";
import { isSignedIn } from "@/lib/session";
import "@/components/profile/profile.css";

export const metadata: Metadata = {
  title: "پروفایل من",
};

export default async function ProfilePage() {
  if (!(await isSignedIn())) redirect("/login?next=/profile");

  return (
    <div className="container">
      <header className="page-header">
        <h1>پروفایل من</h1>
        <p className="muted">اطلاعات، عکس و ترجیحات بازی خود را ویرایش کنید و آمار برد و باخت را ببینید.</p>
      </header>
      <div className="profile-layout">
        <ProfileForm />
        <div className="stack-xl">
          <PlayerStatsCard />
          <PasswordChangeForm />
          <CoachProfileCard />
        </div>
      </div>
      <ServicesHub
        id="profile-services"
        heading="بخش‌های دیگر"
        items={SERVICES_NAV}
        account={<LogoutButton />}
      />
    </div>
  );
}

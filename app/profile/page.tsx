import type { Metadata } from "next";
import Link from "next/link";
import { CoachProfileCard } from "@/components/coaches/coach-profile-card";
import { PasswordChangeForm } from "@/components/profile/password-change-form";
import { PlayerStatsCard } from "@/components/profile/player-stats-card";
import { LogoutButton } from "@/components/logout-button";
import { ProfileForm } from "@/components/profile/profile-form";
import { SocialSettingsForm } from "@/components/profile/social-settings-form";
import { ServicesHub } from "@/components/shell/services-hub";
import { SERVICES_NAV } from "@/components/shell/nav-config";
import { ThemeToggle } from "@/components/theme-toggle";
import { isSignedIn } from "@/lib/session";
import "@/components/profile/profile.css";

export const metadata: Metadata = {
  title: "پروفایل من",
};

export default async function ProfilePage() {
  if (!(await isSignedIn())) {
    return (
      <div className="container">
        <header className="page-header">
          <h1>پروفایل من</h1>
          <p className="muted">برای دیدن اطلاعات حساب وارد شوید. تنظیم نمایش را همین‌جا می‌توانید عوض کنید.</p>
        </header>
        <div className="stack-xl profile-guest">
          <section className="card profile-theme-card" aria-labelledby="theme-setting-title">
            <h2 id="theme-setting-title">نمایش و تم</h2>
            <p className="muted">تم تیره یا روشن را برای همه‌ی صفحه‌ها انتخاب کنید.</p>
            <ThemeToggle />
          </section>
          <Link href="/login?next=/profile" className="btn btn-primary">ورود به حساب</Link>
        </div>
      </div>
    );
  }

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
          <SocialSettingsForm />
          <PasswordChangeForm />
          <CoachProfileCard />
          <section className="card profile-theme-card" aria-labelledby="theme-setting-title">
            <h2 id="theme-setting-title">نمایش و تم</h2>
            <p className="muted">تم تیره یا روشن را برای همه‌ی صفحه‌ها انتخاب کنید.</p>
            <ThemeToggle />
          </section>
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


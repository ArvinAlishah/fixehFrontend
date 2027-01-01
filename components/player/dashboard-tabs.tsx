"use client";

import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { Notice } from "@/components/notice";
import { LedgerList } from "@/components/wallet/ledger-list";
import { LogoutButton } from "@/components/logout-button";
import { NotificationPreferences } from "@/components/notifications/notification-preferences";
import { NotificationsView } from "@/components/notifications/notifications-view";
import { PasswordChangeForm } from "@/components/profile/password-change-form";
import { ProfileForm } from "@/components/profile/profile-form";
import { UserAvatar } from "@/components/ui/user-avatar";
import { PlayerKpiCard } from "./player-kpi-card";
import { PlayerNextSession } from "./player-next-session";
import { PlayerBookingsSection, usePlayerBookings } from "./player-dashboard";
import { useLedger, useWallet } from "@/lib/wallet-hooks";
import { LEDGER_DIRECTION_CREDIT, LEDGER_TYPE_LABELS, formatToman } from "@/lib/wallet";
import { formatCount, formatDateTime, formatPrice, parseApiDateTime } from "@/lib/format";
import { apiFetcher } from "@/lib/fetcher";
import { notificationsKeys } from "@/lib/notifications";
import type { UnreadCount } from "@/lib/notifications";
import useSWR from "swr";
import type { Profile } from "@/lib/profile";
import { proxyPath } from "@/lib/fetcher";
import "./dashboard.css";

export const DASHBOARD_TABS = [
  { value: "overview", label: "نمای کلی" },
  { value: "bookings", label: "رزروها" },
  { value: "wallet", label: "گردش کیف پول" },
  { value: "notifications", label: "اطلاع‌رسانی‌ها" },
  { value: "settings", label: "تنظیمات" },
] as const;

export type DashboardTab = (typeof DASHBOARD_TABS)[number]["value"];

const DASHBOARD_PROFILE_KEY = proxyPath("profile");

function DashboardTabsNav({ active }: { active: DashboardTab }) {
  return (
    <nav className="dashboard-tabs" aria-label="بخش‌های داشبورد">
      <ul className="dashboard-tabs-list">
        {DASHBOARD_TABS.map((tab) => (
          <li key={tab.value}>
            <Link
              href={`/dashboard?tab=${tab.value}`}
              className="dashboard-tab"
              aria-current={active === tab.value ? "page" : undefined}
            >
              {tab.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function OverviewWalletSlice() {
  const { data: wallet } = useWallet();
  const { data: ledgerPage } = useLedger(1);
  // فقط ۵ ردیف اخیر؛ LedgerItem رسید پرداخت نیست — برچسب صرفاً «گردش اخیر کیف پول».
  const recentItems = (ledgerPage?.items ?? []).slice(0, 5);

  return (
    <section className="dashboard-card" aria-labelledby="dashboard-wallet-heading">
      <div className="dashboard-card-head">
        <h2 id="dashboard-wallet-heading" className="h4">
          گردش اخیر کیف پول
        </h2>
        <Link href="/wallet" className="dashboard-card-link">
          کیف پول
        </Link>
      </div>
      <p className="dashboard-balance" aria-label="موجودی کیف پول">
        موجودی فعلی: <strong>{wallet ? formatToman(wallet.balance) : "—"}</strong>
      </p>
      {recentItems.length === 0 ? (
        <p className="muted small">گردشی ثبت نشده است.</p>
      ) : (
        <ul className="dashboard-ledger">
          {recentItems.map((item) => (
            <li key={item.id} className="dashboard-ledger-row">
              <span>{LEDGER_TYPE_LABELS[item.type] ?? "گردش"}</span>
              <span className={item.direction === LEDGER_DIRECTION_CREDIT ? "dashboard-ledger-credit" : "dashboard-ledger-debit"}>
                {formatPrice(item.amount)}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="small muted">مشاهده کامل گردش و رسیدها در <Link href="/wallet">صفحه کیف پول</Link>.</p>
    </section>
  );
}

function OverviewTab() {
  const { data: profile } = useSWR<Profile>(DASHBOARD_PROFILE_KEY, apiFetcher);
  const { data: unread } = useSWR<UnreadCount>(notificationsKeys.unreadCount, apiFetcher);
  const bookingsState = usePlayerBookings();
  const { stats, isLoading, isSessionExpired, error } = bookingsState;
  const unreadCount = unread?.count ?? 0;

  return (
    <div className="dashboard-panel">
      <section className="dashboard-card dashboard-greeting" aria-labelledby="dashboard-greeting-heading">
        <UserAvatar src={profile?.avatarUrl} name={profile ? `${profile.name} ${profile.lastName}` : null} size={56} />
        <div className="stack-sm">
          <h2 id="dashboard-greeting-heading" className="h4">
            سلام، {profile ? `${profile.name} ${profile.lastName}` : "بازیکن"}
          </h2>
          {profile?.playerProfileId ? (
            <Link href={`/players/${profile.playerProfileId}`} className="dashboard-card-link">
              صفحه عمومی بازیکن
            </Link>
          ) : null}
        </div>
      </section>

      {isSessionExpired ? (
        <Notice tone="error">
          نشست شما پایان یافته است. <Link href="/login?next=/dashboard">دوباره وارد شوید</Link>
        </Notice>
      ) : error ? (
        <Notice tone="error">دریافت رزروها ناموفق بود.</Notice>
      ) : null}

      <section className="player-kpis" aria-label="خلاصه وضعیت بازیکن">
        <PlayerKpiCard
          label="بازی‌های این ماه"
          value={`${stats.monthCount.toLocaleString("fa-IR")} بازی`}
          hint="رزروهای فعال و انجام‌شده"
          icon="activity"
          tone="primary"
        />
        <PlayerKpiCard
          label="سانس بعدی"
          value={stats.nextBooking ? formatDateTime(parseApiDateTime(stats.nextBooking.startTime)) : "ثبت نشده"}
          hint={stats.nextBooking ? stats.nextBooking.clubName : "هنوز رزروی ندارید"}
          icon="clock"
          tone="info"
        />
        <PlayerKpiCard
          label="در انتظار پرداخت"
          value={formatPrice(stats.pendingAmount)}
          hint={`${stats.pendingCount.toLocaleString("fa-IR")} رزرو نیازمند پرداخت`}
          icon="wallet"
          tone="warning"
        />
        <PlayerKpiCard
          label={unreadCount > 0 ? "اطلاع‌رسانی‌های خوانده‌نشده" : "اطلاع‌رسانی‌ها"}
          value={formatCount(unreadCount)}
          hint="از هدر و صفحه اطلاع‌رسانی‌ها"
          icon="users"
          tone={unreadCount > 0 ? "info" : "neutral"}
        />
      </section>

      {isLoading ? (
        <p className="muted" role="status">
          در حال دریافت رزروها…
        </p>
      ) : null}

      {bookingsState.isReady ? <PlayerNextSession booking={stats.nextBooking} /> : null}

      <OverviewWalletSlice />

      <section className="dashboard-card" aria-labelledby="dashboard-quick-links-heading">
        <h2 id="dashboard-quick-links-heading" className="h4">
          دسترسی سریع
        </h2>
        <ul className="dashboard-quick-links">
          <li><Link href="/bookings">رزروهای من</Link></li>
          <li><Link href="/orders">سفارش‌های من</Link></li>
          <li><Link href="/notifications">اطلاع‌رسانی‌ها</Link></li>
          <li><Link href="/profile">ویرایش پروفایل</Link></li>
        </ul>
      </section>
    </div>
  );
}

function BookingsTab() {
  const bookingsState = usePlayerBookings();
  return (
    <div className="dashboard-panel">
      <PlayerBookingsSection state={bookingsState} />
    </div>
  );
}

function WalletTab() {
  return (
    <div className="dashboard-panel">
      <section className="dashboard-card" aria-labelledby="dashboard-wallet-full-heading">
        <div className="dashboard-card-head">
          <h2 id="dashboard-wallet-full-heading" className="h4">
            گردش کیف پول
          </h2>
          <Link href="/wallet" className="dashboard-card-link">
            صفحه کامل کیف پول
          </Link>
        </div>
        <LedgerList />
      </section>
    </div>
  );
}

function NotificationsTab() {
  return (
    <div className="dashboard-panel">
      <section className="dashboard-card" aria-labelledby="dashboard-notifications-heading">
        <div className="dashboard-card-head">
          <h2 id="dashboard-notifications-heading" className="h4">
            اطلاع‌رسانی‌ها
          </h2>
          <Link href="/notifications" className="dashboard-card-link">
            صفحه کامل
          </Link>
        </div>
        <NotificationsView />
      </section>
    </div>
  );
}

function SettingsTab() {
  return (
    <div className="dashboard-panel">
      <section className="dashboard-card" aria-labelledby="dashboard-settings-heading">
        <div className="dashboard-card-head">
          <h2 id="dashboard-settings-heading" className="h4">
            تنظیمات حساب
          </h2>
          <Link href="/profile" className="dashboard-card-link">
            صفحه کامل پروفایل
          </Link>
        </div>
        <ProfileForm />
      </section>
      <section className="dashboard-card" aria-labelledby="dashboard-password-heading">
        <h2 id="dashboard-password-heading" className="h4">
          تغییر رمز عبور
        </h2>
        <PasswordChangeForm />
      </section>
      <section className="dashboard-card" aria-labelledby="dashboard-prefs-heading">
        <h2 id="dashboard-prefs-heading" className="h4">
          تنظیمات اطلاع‌رسانی
        </h2>
        <NotificationPreferences />
      </section>
      <section className="dashboard-card" aria-labelledby="dashboard-logout-heading">
        <h2 id="dashboard-logout-heading" className="h4">
          خروج از حساب
        </h2>
        <LogoutButton />
      </section>
    </div>
  );
}

const TAB_PANELS: Record<DashboardTab, () => ReactNode> = {
  overview: OverviewTab,
  bookings: BookingsTab,
  wallet: WalletTab,
  notifications: NotificationsTab,
  settings: SettingsTab,
};

function DashboardTabsInner() {
  const searchParams = useSearchParams();
  const rawTab = searchParams.get("tab");
  const active: DashboardTab = DASHBOARD_TABS.some((tab) => tab.value === rawTab)
    ? (rawTab as DashboardTab)
    : "overview";
  const ActivePanel = TAB_PANELS[active];

  return (
    <div className="dashboard-tabs-root">
      <DashboardTabsNav active={active} />
      {/* فقط تب فعال سوار می‌شود؛ تب‌های دیگر هیچ درخواستی نمی‌فرستند */}
      <div role="region" aria-label={DASHBOARD_TABS.find((tab) => tab.value === active)?.label}>
        <ActivePanel />
      </div>
    </div>
  );
}

export function DashboardTabs() {
  return (
    <Suspense fallback={<p className="muted" role="status">در حال بارگذاری داشبورد…</p>}>
      <DashboardTabsInner />
    </Suspense>
  );
}

"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import useSWR from "swr";
import { apiFetcher } from "@/lib/fetcher";
import { ApiError } from "@/lib/errors";
import {
  fetchProfileSummary,
  overviewKey,
  summaryKey,
  type HubModule,
  type ProfileOverview,
  type ProfileSummary,
} from "@/lib/profile-hub";
import { formatCount } from "@/lib/format";
import { UserAvatar } from "@/components/ui/user-avatar";
import { PasswordChangeForm } from "@/components/profile/password-change-form";
import { FriendsView } from "@/components/friends/friends-view";
import { useToast } from "@/components/toast/toast-provider";
import { ProfileForm } from "./profile-form";
import { SocialSettingsForm } from "./social-settings-form";
import { SportPreferencesForm } from "./sport-preferences-form";
import { ProfileDrawerMenu } from "./profile-drawer-menu";
import {
  BookingsTab,
  MatchesTab,
  OrdersTab,
  FavoritesView,
  WalletView,
  HubError,
  HubSkeleton,
  HubSectionBoundary,
} from "./hub-sections";
import "./profile-hub.css";

type View = "main" | "edit" | "privacy" | "password" | "wallet" | "favorites" | "friends";
type Tab = "bookings" | "matches" | "orders";

type HubIconName = "menu" | "back" | "share" | "calendar" | "trophy" | "bag" | "pin";

const HUB_ICONS: Record<HubIconName, ReactNode> = {
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  back: <path d="m9 5 7 7-7 7" />,
  share: <path d="M12 16V3m-5 5 5-5 5 5M5 13v7h14v-7" />,
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M8 3v4M16 3v4M3 11h18" />
    </>
  ),
  trophy: (
    <>
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0Z" />
      <path d="M7 6H4a2 2 0 0 0 2 4h1M17 6h3a2 2 0 0 1-2 4h-1" />
    </>
  ),
  bag: (
    <>
      <path d="M6 8h12l1 12H5L6 8Z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s7-5.5 7-12a7 7 0 1 0-14 0c0 6.5 7 12 7 12Z" />
      <circle cx="12" cy="9" r="2.5" />
    </>
  ),
};

function Icon({ name }: { name: HubIconName }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {HUB_ICONS[name]}
    </svg>
  );
}

const tabs: { id: Tab; label: string; icon: HubIconName }[] = [
  { id: "bookings", label: "رزروها", icon: "calendar" },
  { id: "matches", label: "مسابقات و آمار", icon: "trophy" },
  { id: "orders", label: "سفارش‌ها", icon: "bag" },
];

export function ProfileHub({ canManageClub }: { canManageClub: boolean }) {
  const [view, updateView] = useState<View>("main");
  const [profileDirty, setProfileDirty] = useState(false);
  const [socialDirty, setSocialDirty] = useState(false);
  const [sportsDirty, setSportsDirty] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  function setView(next: View) {
    if ((profileDirty || socialDirty || sportsDirty) && !window.confirm("تغییرات ذخیره نشده است. از این بخش خارج می‌شوید؟")) return;
    updateView(next);
    requestAnimationFrame(() => document.getElementById("hub-view-title")?.focus());
  }

  const [tab, setTab] = useState<Tab>("bookings");
  const overview = useSWR<ProfileOverview>(overviewKey, apiFetcher);
  const summary = useSWR<ProfileSummary | null>(summaryKey, fetchProfileSummary);
  const toast = useToast();
  const data = overview.data;
  const summaryData = summary.data ?? null;
  const unavailable = (module: HubModule) => data?.unavailableModules.includes(module) ?? false;
  const warning = (module: HubModule, label: string) =>
    unavailable(module) ? (
      <HubError error={new ApiError(503, `${label} موقتاً در دسترس نیست.`)} retry={() => void overview.mutate()} />
    ) : null;
  const name = summaryData?.displayName.trim() || "پروفایل من";
  const publicId = summaryData?.profileId;
  const username = summaryData?.username ?? null;

  function selectTab(next: Tab) {
    setTab(next);
    setView("main");
  }

  async function share() {
    if (!publicId) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/players/${publicId}`);
      toast.success("لینک پروفایل کپی شد.");
    } catch {
      toast.error("کپی لینک انجام نشد. از لینک پروفایل عمومی استفاده کنید.");
    }
  }

  const titles: Record<View, string> = {
    main: "پروفایل من",
    edit: "ویرایش پروفایل",
    privacy: "حریم خصوصی",
    password: "تغییر رمز عبور",
    wallet: "کیف پول",
    favorites: "ذخیره‌شده‌ها",
    friends: "دوستان",
  };
  const location = summaryData?.city?.trim() || "";

  return (
    <div className="profile-hub" dir="rtl">
      {view !== "main" ? (
        <>
          <div className="hub-view-head">
            <button type="button" className="hub-icon" aria-label="بازگشت به پروفایل" onClick={() => setView("main")}>
              <Icon name="back" />
            </button>
            <h1 id="hub-view-title" tabIndex={-1}>
              {titles[view]}
            </h1>
          </div>
          {view === "edit" && (
            <>
              <ProfileForm onDirtyChange={setProfileDirty} />
              <SocialSettingsForm mode="username" onDirtyChange={setSocialDirty} />
              {warning("sports", "ورزش‌ها")}
              <SportPreferencesForm onDirtyChange={setSportsDirty} />
            </>
          )}
          {view === "privacy" && <SocialSettingsForm mode="privacy" onDirtyChange={setSocialDirty} />}
          {view === "password" && <PasswordChangeForm />}
          {view === "wallet" && (
            <>
              {warning("wallet", "کیف پول")}
              <WalletView />
            </>
          )}
          {view === "favorites" && <FavoritesView />}
          {view === "friends" && (
            <>
              {warning("followers", "دوستان")}
              {warning("following", "دنبال‌شوندگان")}
              <FriendsView />
            </>
          )}
        </>
      ) : (
        <>
          <div className="hub-utility">
            <strong dir="ltr" className="hub-handle">
              {username ? `@${username.toLowerCase()}` : "پروفایل من"}
            </strong>
            <div className="hub-tools">
              <button
                type="button"
                className="hub-icon"
                aria-label="کپی لینک پروفایل عمومی"
                disabled={!publicId}
                onClick={() => void share()}
              >
                <Icon name="share" />
              </button>
              <button
                type="button"
                className="hub-icon hub-menu-btn"
                aria-label="منوی تنظیمات و حساب کاربری"
                aria-haspopup="dialog"
                aria-expanded={drawerOpen}
                aria-controls="profile-drawer"
                onClick={() => setDrawerOpen(true)}
              >
                <Icon name="menu" />
              </button>
            </div>
          </div>

          <section className="hub-hero" aria-label="اطلاعات پروفایل">
            <div className="hub-identity">
              <UserAvatar size={76} src={summaryData?.avatarUrl ?? null} name={name} />
              <div className="hub-counters">
                <button type="button" className="hub-counter" onClick={() => selectTab("bookings")}>
                  <strong>{summaryData ? formatCount(summaryData.bookingsCount) : "—"}</strong>
                  <span>رزروها</span>
                </button>
                <button type="button" className="hub-counter" onClick={() => selectTab("matches")}>
                  <strong>{summaryData ? formatCount(summaryData.activitiesCount) : "—"}</strong>
                  <span>بازی‌ها و فعالیت‌ها</span>
                </button>
                <button type="button" className="hub-counter" onClick={() => setView("friends")}>
                  <strong>{summaryData ? formatCount(summaryData.friendsCount) : "—"}</strong>
                  <span>دوستان</span>
                </button>
              </div>
            </div>

            {summary.isLoading ? (
              <HubSkeleton />
            ) : summary.error ? (
              <HubError error={summary.error} retry={() => void summary.mutate()} />
            ) : summaryData ? (
              <div className="hub-bio">
                <div className="hub-name-row">
                  <h1>{name}</h1>
                  {summaryData.isPrivate ? <span className="hub-private-badge">پروفایل خصوصی</span> : null}
                </div>
                {location ? (
                  <p className="hub-location">
                    <Icon name="pin" />
                    <span>{location}</span>
                  </p>
                ) : null}
                {data?.bio ? <p className="hub-bio-text">{data.bio}</p> : null}
              </div>
            ) : (
              <div className="hub-bio">
                <div className="hub-name-row">
                  <h1>پروفایل من</h1>
                </div>
                <p className="hub-bio-text">هنوز پروفایلی برای حساب شما ساخته نشده است. با ویرایش پروفایل آن را تکمیل کنید.</p>
              </div>
            )}

            <div className="hub-actions">
              <button type="button" className="btn hub-primary-btn" onClick={() => setView("edit")}>
                ویرایش پروفایل
              </button>
              <button type="button" className="btn hub-secondary-btn" onClick={() => setView("wallet")}>
                کیف پول
              </button>
              {publicId ? (
                <Link className="btn hub-public-btn" href={`/players/${publicId}`}>
                  مشاهده پروفایل عمومی
                </Link>
              ) : (
                <button type="button" className="btn hub-public-btn" disabled>
                  مشاهده پروفایل عمومی
                </button>
              )}
            </div>
          </section>

          <div className="hub-tabs" role="tablist" aria-label="فعالیت‌های من">
            {tabs.map((item, index) => (
              <button
                key={item.id}
                type="button"
                id={`hub-tab-${item.id}`}
                aria-controls={`hub-panel-${item.id}`}
                className="hub-tab"
                role="tab"
                aria-selected={tab === item.id}
                tabIndex={tab === item.id ? 0 : -1}
                onClick={() => setTab(item.id)}
                onKeyDown={(event) => {
                  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                  event.preventDefault();
                  const next =
                    event.key === "Home" ? 0 : event.key === "End" ? 2 : (index + (event.key === "ArrowLeft" ? 1 : 2)) % 3;
                  setTab(tabs[next].id);
                  document.getElementById(`hub-tab-${tabs[next].id}`)?.focus();
                }}
              >
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </button>
            ))}
          </div>

          <div
            className="hub-content"
            role="tabpanel"
            id={`hub-panel-${tab}`}
            aria-labelledby={`hub-tab-${tab}`}
            tabIndex={0}
          >
            <HubSectionBoundary key={tab}>
              {tab === "bookings" ? (
                <BookingsTab />
              ) : tab === "matches" ? (
                <MatchesTab statisticsUnavailable={unavailable("statistics")} retry={() => void overview.mutate()} />
              ) : (
                <OrdersTab />
              )}
            </HubSectionBoundary>
          </div>
        </>
      )}

      <ProfileDrawerMenu
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onSelectView={(next) => {
          setDrawerOpen(false);
          setView(next);
        }}
        onSelectTab={(next) => {
          setDrawerOpen(false);
          selectTab(next);
        }}
        canManageClub={canManageClub}
      />
    </div>
  );
}

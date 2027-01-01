"use client";

import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { ApiError } from "@/lib/errors";
import type { Profile } from "@/lib/profile";
import type { SocialProfile } from "@/lib/social";
import { bookingsKey, fetchBookings, overviewKey, type HubModule, type ProfileOverview } from "@/lib/profile-hub";
import { formatCount } from "@/lib/format";
import { UserAvatar } from "@/components/ui/user-avatar";
import { LogoutButton } from "@/components/logout-button";
import { PasswordChangeForm } from "@/components/profile/password-change-form";
import { NotificationsView } from "@/components/notifications/notifications-view";
import { FriendsView } from "@/components/friends/friends-view";
import { useToast } from "@/components/toast/toast-provider";
import { ProfileForm } from "./profile-form";
import { SocialSettingsForm } from "./social-settings-form";
import { SportPreferencesForm } from "./sport-preferences-form";
import { BookingsTab, MatchesTab, OrdersTab, FavoritesView, WalletView, HubError, HubSkeleton, HubSectionBoundary } from "./hub-sections";
import "./profile-hub.css";

type View = "main" | "edit" | "settings" | "privacy" | "password" | "wallet" | "favorites" | "notifications" | "friends";
type Tab = "bookings" | "matches" | "orders";
const tabs: { id: Tab; label: string }[] = [{ id: "bookings", label: "رزروها" }, { id: "matches", label: "مسابقات و آمار" }, { id: "orders", label: "سفارش‌ها" }];
function Icon({ name }: { name: string }) { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{name === "menu" ? <path d="M4 6h16M4 12h16M4 18h16" /> : name === "back" ? <path d="m9 5 7 7-7 7" /> : name === "share" ? <><path d="M12 16V3m-5 5 5-5 5 5M5 13v7h14v-7" /></> : name === "bell" ? <><path d="M5 17h14l-2-4V9a5 5 0 0 0-10 0v4l-2 4Z" /><path d="M10 21h4" /></> : <><circle cx="12" cy="12" r="8" /><path d="M12 8v5m0 3h.01" /></>}</svg>; }

export function ProfileHub({ canManageClub }: { canManageClub: boolean }) {
  const [view, updateView] = useState<View>("main");
  const [profileDirty, setProfileDirty] = useState(false);
  const [socialDirty, setSocialDirty] = useState(false);
  const [sportsDirty, setSportsDirty] = useState(false);
  function setView(next: View) {
    if ((profileDirty || socialDirty || sportsDirty) && !window.confirm("تغییرات ذخیره نشده است. از این بخش خارج می‌شوید؟")) return;
    updateView(next);
    requestAnimationFrame(() => document.getElementById("hub-view-title")?.focus());
  }
  const [tab, setTab] = useState<Tab>("bookings");
  const overview = useSWR<ProfileOverview>(overviewKey, apiFetcher);
  const profile = useSWR<Profile>(proxyPath("profile"), apiFetcher);
  const social = useSWR<SocialProfile>(proxyPath("social/me"), apiFetcher);
  const bookings = useSWR(bookingsKey(), fetchBookings);
  const toast = useToast();
  const data = overview.data;
  const unavailable = (module: HubModule) => data?.unavailableModules.includes(module) ?? false;
  const warning = (module: HubModule, label: string) => unavailable(module) ? <HubError error={new ApiError(503, `${label} موقتاً در دسترس نیست.`)} retry={() => void overview.mutate()} /> : null;
  const name = data?.displayName || (profile.data ? `${profile.data.name} ${profile.data.lastName}`.trim() : "پروفایل من");
  const publicId = data?.profileId || social.data?.profileId || profile.data?.playerProfileId;
  const username = data?.username ?? social.data?.username;
  function selectTab(next: Tab) { setTab(next); setView("main"); }
  async function share() {
    if (!publicId) return;
    try { await navigator.clipboard.writeText(`${window.location.origin}/players/${publicId}`); toast.success("لینک پروفایل کپی شد."); } catch { toast.error("کپی لینک انجام نشد. از لینک پروفایل عمومی استفاده کنید."); }
  }
  function row(label: string, action: () => void) { return <button className="hub-settings-row" onClick={action}><span>{label}</span><span aria-hidden="true">‹</span></button>; }
  const titles: Record<View, string> = { main: "پروفایل من", edit: "ویرایش پروفایل", settings: "تنظیمات", privacy: "حریم خصوصی", password: "تغییر رمز عبور", wallet: "کیف پول", favorites: "ذخیره‌شده‌ها", notifications: "اعلان‌ها", friends: "دوستان" };
  return <div className="profile-hub" dir="rtl">
    {view !== "main" ? <><div className="hub-view-head"><button className="hub-icon" aria-label="بازگشت به پروفایل" onClick={() => setView("main")}><Icon name="back" /></button><h1 id="hub-view-title" tabIndex={-1}>{titles[view]}</h1></div>
      {view === "edit" && <><ProfileForm onDirtyChange={setProfileDirty} /><SocialSettingsForm mode="username" onDirtyChange={setSocialDirty} />{warning("sports", "ورزش‌ها")}<SportPreferencesForm onDirtyChange={setSportsDirty} /></>}
      {view === "settings" && <><h2>حساب و امنیت</h2><div className="hub-settings-group">{row("حریم خصوصی", () => setView("privacy"))}{row("تغییر رمز عبور", () => setView("password"))}</div><h2>فعالیت‌ها و امور مالی من</h2><div className="hub-settings-group">{row("رزروهای من", () => selectTab("bookings"))}{row("کیف پول و تراکنش‌ها", () => setView("wallet"))}{row("سفارش‌های من", () => selectTab("orders"))}{row("ذخیره‌شده‌ها / علاقه‌مندی‌ها", () => setView("favorites"))}</div>{warning("role", "نقش کاربری")}{canManageClub && <Link className="hub-settings-row" href="/panel">پنل باشگاه</Link>}{data?.isCoach && !unavailable("role") && <p className="muted">حساب مربی؛ پنل مستقل مربیان هنوز در دسترس نیست.</p>}<h2>پشتیبانی</h2><Link className="hub-settings-row" href="/support">پشتیبانی و ثبت بازخورد</Link><div className="hub-settings-row danger"><LogoutButton /></div></>}
      {view === "privacy" && <SocialSettingsForm mode="privacy" onDirtyChange={setSocialDirty} />}{view === "password" && <PasswordChangeForm />}{view === "wallet" && <>{warning("wallet", "کیف پول")}<WalletView /></>}{view === "favorites" && <FavoritesView />}{view === "notifications" && <>{warning("notifications", "اعلان‌ها")}<NotificationsView /></>}{view === "friends" && <>{warning("followers", "دوستان")}{warning("following", "دنبال‌شوندگان")}<FriendsView /></>}
    </> : <>
      <div className="hub-utility"><strong dir="ltr">{username ? `@${username.toLowerCase()}` : "پروفایل من"}</strong><div className="hub-tools"><button className="hub-icon" aria-label={data?.notificationsCount != null && !unavailable("notifications") ? `اعلان‌ها، ${formatCount(data.notificationsCount)} خوانده‌نشده` : "اعلان‌ها"} onClick={() => setView("notifications")}><Icon name="bell" /></button><button className="hub-icon" aria-label="تنظیمات" onClick={() => setView("settings")}><Icon name="menu" /></button></div></div>
      <section className="hub-hero" aria-label="اطلاعات پروفایل"><div className="hub-identity"><UserAvatar size={88} src={data?.avatarUrl ?? profile.data?.avatarUrl} name={name} /><div className="hub-counters"><button className="hub-counter" onClick={() => selectTab("bookings")}><strong>{bookings.data ? formatCount(bookings.data.total) : "—"}</strong><span>رزروها</span></button><button className="hub-counter" onClick={() => selectTab("matches")}><strong>{data?.matchesCount != null && !unavailable("statistics") ? formatCount(data.matchesCount) : "—"}</strong><span>بازی‌ها و فعالیت‌ها</span></button><button className="hub-counter" onClick={() => setView("friends")}><strong>{data?.followersCount != null && !unavailable("followers") ? formatCount(data.followersCount) : "—"}</strong><span>دوستان</span></button></div></div>
        {overview.isLoading ? <HubSkeleton /> : overview.error ? <HubError error={overview.error} retry={() => void overview.mutate()} /> : <div className="hub-bio"><h1>{name}</h1>{(data?.city || data?.province) && <p className="muted">{[data.city, data.province].filter(Boolean).join("، ")}</p>}{data?.bio && <p>{data.bio}</p>}{social.data?.isPrivate && <span className="muted">پروفایل خصوصی</span>}</div>}
        <div className="hub-actions"><button className="btn" onClick={() => setView("edit")}>ویرایش پروفایل</button><button className="btn" onClick={() => setView("wallet")}>کیف پول</button><button className="hub-icon" aria-label="کپی لینک پروفایل عمومی" disabled={!publicId} onClick={() => void share()}><Icon name="share" /></button></div>{publicId && <Link className="profile-public-link" href={`/players/${publicId}`}>مشاهده پروفایل عمومی</Link>}
      </section>
      <div className="hub-tabs" role="tablist" aria-label="فعالیت‌های من">{tabs.map((item, index) => <button key={item.id} id={`hub-tab-${item.id}`} aria-controls={`hub-panel-${item.id}`} className="hub-tab" role="tab" aria-selected={tab === item.id} tabIndex={tab === item.id ? 0 : -1} onClick={() => setTab(item.id)} onKeyDown={(event) => { if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return; event.preventDefault(); const next = event.key === "Home" ? 0 : event.key === "End" ? 2 : (index + (event.key === "ArrowLeft" ? 1 : 2)) % 3; setTab(tabs[next].id); document.getElementById(`hub-tab-${tabs[next].id}`)?.focus(); }}>{item.label}</button>)}</div>
      <div className="hub-content" role="tabpanel" id={`hub-panel-${tab}`} aria-labelledby={`hub-tab-${tab}`} tabIndex={0}><HubSectionBoundary key={tab}>{tab === "bookings" ? <BookingsTab /> : tab === "matches" ? <MatchesTab statisticsUnavailable={unavailable("statistics")} retry={() => void overview.mutate()} /> : <OrdersTab />}</HubSectionBoundary></div>
    </>}
  </div>;
}

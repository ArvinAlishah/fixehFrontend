"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import useSWR from "swr";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { UserAvatar } from "@/components/ui/user-avatar";
import { cartPreviewKey, fetchCartPreview, useCartCount, type CartPreview } from "@/lib/cart";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { toPersianDigits } from "@/lib/jalali";
import type { Profile } from "@/lib/profile";
import { useIsMobile } from "@/lib/use-media-query";
import { toggleTheme, useIsDark } from "@/lib/use-theme";
import {
  BrandMark,
  ChevronDownIcon,
  HomeIcon,
  MoonIcon,
  PlusIcon,
  ShoppingCartIcon,
  SunIcon,
  TrophyIcon,
  UserIcon,
  ZapIcon,
} from "@/components/home/fixeh-home-icons";
import { CartPopover } from "./cart-popover";
import { NotificationPopover } from "./notification-popover";

type SiteHeaderProps = {
  isSignedIn: boolean;
  onOpenFixsho: () => void;
  isFixshoOpen?: boolean;
};

const MORE_LINKS = [
  { href: "/tournaments", label: "تورنمنت‌ها" },
  { href: "/coaches", label: "مربیان" },
  { href: "/marketplace", label: "بازارچه" },
  { href: "/panel", label: "پنل باشگاه" },
] as const;

const PROFILE_KEY = proxyPath("profile");

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/clubs") return pathname === "/clubs" || pathname.startsWith("/clubs/") || pathname === "/courts" || pathname.startsWith("/courts/");
  return pathname === href || pathname.startsWith(`${href}/`);
}

function CameraGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.6l1.2-1.8h5.4L15.9 6h1.6A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5v-8Z" />
      <circle cx="12" cy="12.5" r="3.2" />
    </svg>
  );
}

export function SiteHeader({ isSignedIn, onOpenFixsho, isFixshoOpen = false }: SiteHeaderProps) {
  const pathname = usePathname();
  const isDark = useIsDark();
  const isMobile = useIsMobile();
  const localCartCount = useCartCount();
  const cartPreview = useSWR<CartPreview>(
    isSignedIn ? cartPreviewKey : null,
    fetchCartPreview,
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );
  const cartCount = isSignedIn ? (cartPreview.data?.itemCount ?? 0) : localCartCount;
  const [moreOpen, setMoreOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);
  const [openPopover, setOpenPopover] = useState<"notifications" | "cart" | null>(null);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const cartLabel = cartCount > 99 ? `${toPersianDigits(99)}+` : toPersianDigits(cartCount);

  const { data: profile } = useSWR<Profile>(
    isSignedIn ? PROFILE_KEY : null,
    apiFetcher,
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );
  const displayName = `${profile?.name ?? ""} ${profile?.lastName ?? ""}`.trim();

  useEffect(() => {
    setMoreOpen(false);
    setSheetOpen(false);
    setAccountOpen(false);
    setAccountSheetOpen(false);
    setOpenPopover(null);
    setAccountError(null);
  }, [pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const handlePointer = (event: MouseEvent | TouchEvent) => {
      if (moreRef.current && !moreRef.current.contains(event.target as Node)) {
        setMoreOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("touchstart", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("touchstart", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [moreOpen]);

  useEffect(() => {
    if (!accountOpen) return;
    const handlePointer = (event: MouseEvent | TouchEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAccountOpen(false);
    };
    document.addEventListener("mousedown", handlePointer);
    document.addEventListener("touchstart", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointer);
      document.removeEventListener("touchstart", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [accountOpen]);

  const handleToggleTheme = useCallback(() => {
    toggleTheme();
  }, []);

  const handleSheetFixsho = useCallback(() => {
    setSheetOpen(false);
    window.setTimeout(() => onOpenFixsho(), 0);
  }, [onOpenFixsho]);

  const closeAccountMenus = useCallback(() => {
    setAccountOpen(false);
    setAccountSheetOpen(false);
  }, []);

  const togglePopover = useCallback((popover: "notifications" | "cart") => {
    setMoreOpen(false);
    setSheetOpen(false);
    setAccountOpen(false);
    setAccountSheetOpen(false);
    setOpenPopover((current) => (current === popover ? null : popover));
  }, []);

  const handleAccountClick = useCallback(() => {
    setAccountError(null);
    setMoreOpen(false);
    setSheetOpen(false);
    setOpenPopover(null);
    if (isMobile) {
      setAccountOpen(false);
      setAccountSheetOpen(true);
    } else {
      setAccountOpen((open) => !open);
    }
  }, [isMobile]);

  const handleLogout = useCallback(async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setAccountError(null);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", cache: "no-store" });
      if (!response.ok) throw new Error("خروج از حساب انجام نشد. دوباره تلاش کنید.");
      window.location.replace("/");
    } catch (error) {
      setAccountError(error instanceof Error ? error.message : "خروج از حساب انجام نشد.");
      setLoggingOut(false);
    }
  }, [loggingOut]);

  const homeActive = isRouteActive(pathname, "/");
  const matchesActive = isRouteActive(pathname, "/matches");
  const clubsActive = isRouteActive(pathname, "/clubs");
  const profileActive = isRouteActive(pathname, "/profile");
  const profileHref = isSignedIn ? "/profile" : "/login?next=%2Fprofile";

  const navLinks = (
    <>
      <Link
        href="/"
        className={`fxh-nav-pill${homeActive ? " fxh-nav-active" : ""}`}
        aria-current={homeActive ? "page" : undefined}
      >
        <HomeIcon size={18} />
        <span>خانه</span>
      </Link>
      <Link
        href="/matches"
        className={`fxh-nav-link${matchesActive ? " fxh-nav-link-active" : ""}`}
        aria-current={matchesActive ? "page" : undefined}
      >
        <TrophyIcon size={18} />
        <span>مسابقات</span>
      </Link>
      <Link
        href="/clubs"
        className="fxh-nav-cta"
        aria-current={clubsActive ? "page" : undefined}
      >
        <PlusIcon size={18} />
        <span>رزرو زمین</span>
      </Link>
      <button
        type="button"
        className={`fxh-nav-link${isFixshoOpen ? " fxh-nav-link-active" : ""}`}
        aria-haspopup="dialog"
        aria-expanded={isFixshoOpen}
        onClick={onOpenFixsho}
      >
        <ZapIcon size={18} />
        <span>فیکس‌شو</span>
      </button>
      <Link
        href={profileHref}
        className={`fxh-nav-link${profileActive ? " fxh-nav-link-active" : ""}`}
        aria-current={profileActive ? "page" : undefined}
      >
        <UserIcon size={18} />
        <span>پروفایل</span>
      </Link>
    </>
  );

  const accountMeta = (
    <div className="fxh-account-meta">
      <span className="fxh-account-name">{displayName || "کاربر فیکسه"}</span>
      {profile?.mobile ? (
        <span className="fxh-account-mobile" dir="ltr">
          {toPersianDigits(profile.mobile)}
        </span>
      ) : null}
    </div>
  );

  return (
    <header className="fxh-header">
      <div className="fxh-container fxh-header-inner">
        {/^\/courts\/\d+$/.test(pathname) ? (
          <button
            type="button"
            className="fxh-back"
            aria-label="بازگشت به صفحه قبل"
            onClick={() => {
              // فقط اگر صفحه قبلی از خود سایت باشد برمی‌گردیم؛ وگرنه به صفحه باشگاه.
              const nav = (window as unknown as { navigation?: { canGoBack?: boolean } }).navigation;
              if (nav?.canGoBack) window.history.back();
              else window.location.assign(document.querySelector<HTMLElement>("[data-back-href]")?.dataset.backHref ?? "/clubs");
            }}
          >
            <span aria-hidden="true">→</span>
          </button>
        ) : null}
        <Link href="/" className="fxh-brand" aria-label="فیکسه — صفحه اصلی">
          <BrandMark className="fxh-brand-mark" />
          <span className="fxh-brand-word">فیکسه</span>
        </Link>

        <nav className="fxh-nav" aria-label="ناوبری اصلی">
          {navLinks}
        </nav>

        <div className="fxh-header-actions">
          <div className="fxh-more" ref={moreRef}>
            <button
              type="button"
              className="fxh-more-btn"
              aria-haspopup="menu"
              aria-expanded={moreOpen}
              aria-controls="fxh-more-menu"
              onClick={() => {
                setOpenPopover(null);
                setMoreOpen((open) => !open);
              }}
            >
              <span>بیشتر</span>
              <ChevronDownIcon size={18} className={moreOpen ? "fxh-chevron-open" : undefined} />
            </button>
            {moreOpen ? (
              <div id="fxh-more-menu" role="menu" className="fxh-menu" aria-label="بیشتر">
                {MORE_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    role="menuitem"
                    className="fxh-menu-item"
                    onClick={() => setMoreOpen(false)}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          <button
            type="button"
            className="fxh-icon-btn"
            aria-label="تغییر تم روشن و تاریک"
            title="تغییر تم روشن و تاریک"
            onClick={handleToggleTheme}
          >
            {isDark ? <SunIcon size={18} /> : <MoonIcon size={18} />}
          </button>

          <NotificationPopover
            isSignedIn={isSignedIn}
            open={openPopover === "notifications"}
            onToggle={() => togglePopover("notifications")}
            onClose={() => setOpenPopover(null)}
          />

          <CartPopover
            isSignedIn={isSignedIn}
            count={cartCount}
            open={openPopover === "cart"}
            onToggle={() => togglePopover("cart")}
            onClose={() => setOpenPopover(null)}
          />

          {isSignedIn ? (
            <div className="fxh-account" ref={accountRef}>
              <button
                type="button"
                className="fxh-avatar-btn"
                aria-label={displayName ? `حساب کاربری ${displayName}` : "حساب کاربری"}
                aria-haspopup={isMobile ? "dialog" : "menu"}
                aria-expanded={isMobile ? accountSheetOpen : accountOpen}
                onClick={handleAccountClick}
              >
                <UserAvatar src={profile?.avatarUrl} name={displayName} size={32} alt="" />
              </button>
              {!isMobile && accountOpen ? (
                <div id="fxh-account-menu" role="menu" className="fxh-menu fxh-account-menu" aria-label="حساب کاربری">
                  <div className="fxh-account-head">
                    <UserAvatar src={profile?.avatarUrl} name={displayName} size={44} alt="" />
                    {accountMeta}
                  </div>
                  <div className="fxh-account-divider" aria-hidden="true" />
                  <Link href="/profile" role="menuitem" className="fxh-menu-item fxh-account-item" onClick={closeAccountMenus}>
                    پروفایل من
                  </Link>
                  <Link
                    href="/profile#avatar"
                    role="menuitem"
                    className="fxh-menu-item fxh-account-item fxh-account-item-avatar"
                    onClick={closeAccountMenus}
                  >
                    <CameraGlyph />
                    <span>تغییر تصویر پروفایل</span>
                  </Link>
                  <Link href="/bookings" role="menuitem" className="fxh-menu-item fxh-account-item" onClick={closeAccountMenus}>
                    رزروهای من
                  </Link>
                  <Link href="/wallet" role="menuitem" className="fxh-menu-item fxh-account-item" onClick={closeAccountMenus}>
                    کیف پول
                  </Link>
                  <Link href="/dashboard" role="menuitem" className="fxh-menu-item fxh-account-item" onClick={closeAccountMenus}>
                    داشبورد
                  </Link>
                  <div className="fxh-account-divider" aria-hidden="true" />
                  {accountError ? (
                    <p className="fxh-account-error" role="alert">{accountError}</p>
                  ) : null}
                  <button
                    type="button"
                    role="menuitem"
                    className="fxh-menu-item fxh-account-item fxh-account-logout"
                    onClick={handleLogout}
                    disabled={loggingOut}
                  >
                    {loggingOut ? "در حال خروج…" : "خروج از حساب"}
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <Link href={profileHref} className="fxh-login-btn">
              ورود / ثبت‌نام
            </Link>
          )}

          <button
            type="button"
            className="fxh-mobile-more"
            aria-haspopup="dialog"
            aria-expanded={sheetOpen}
            onClick={() => {
              setOpenPopover(null);
              setSheetOpen(true);
            }}
          >
            بیشتر
          </button>
        </div>
      </div>

      <BottomSheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="منو">
        <nav className="fxh-sheet-nav" aria-label="ناوبری موبایل">
          <Link
            href="/"
            className={`fxh-sheet-nav-link${homeActive ? " is-active" : ""}`}
            aria-current={homeActive ? "page" : undefined}
            onClick={() => setSheetOpen(false)}
          >
            <HomeIcon size={18} />
            <span>خانه</span>
          </Link>
          <Link
            href="/matches"
            className={`fxh-sheet-nav-link${matchesActive ? " is-active" : ""}`}
            aria-current={matchesActive ? "page" : undefined}
            onClick={() => setSheetOpen(false)}
          >
            <TrophyIcon size={18} />
            <span>مسابقات</span>
          </Link>
          <Link
            href="/clubs"
            className="fxh-sheet-nav-link fxh-sheet-nav-cta"
            onClick={() => setSheetOpen(false)}
          >
            <PlusIcon size={18} />
            <span>رزرو زمین</span>
          </Link>
          <button type="button" className="fxh-sheet-nav-link" onClick={handleSheetFixsho}>
            <ZapIcon size={18} />
            <span>فیکس‌شو</span>
          </button>
          <Link
            href={profileHref}
            className={`fxh-sheet-nav-link${profileActive ? " is-active" : ""}`}
            aria-current={profileActive ? "page" : undefined}
            onClick={() => setSheetOpen(false)}
          >
            <UserIcon size={18} />
            <span>پروفایل</span>
          </Link>

          <div className="fxh-sheet-divider" aria-hidden="true" />

          {MORE_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`fxh-sheet-nav-link${isRouteActive(pathname, item.href) ? " is-active" : ""}`}
              onClick={() => setSheetOpen(false)}
            >
              <span>{item.label}</span>
            </Link>
          ))}

          <div className="fxh-sheet-divider" aria-hidden="true" />

          <Link href="/cart" className="fxh-sheet-nav-link" onClick={() => setSheetOpen(false)}>
            <ShoppingCartIcon size={18} />
            <span>سبد رزرو{cartCount > 0 ? ` (${cartLabel})` : ""}</span>
          </Link>

          {!isSignedIn ? (
            <Link href={profileHref} className="fxh-sheet-login" onClick={() => setSheetOpen(false)}>
              ورود / ثبت‌نام
            </Link>
          ) : null}
        </nav>
      </BottomSheet>

      {isSignedIn ? (
        <BottomSheet open={accountSheetOpen} onClose={() => setAccountSheetOpen(false)} title="حساب کاربری">
          <div className="fxh-account-sheet">
            <div className="fxh-account-sheet-head">
              <UserAvatar src={profile?.avatarUrl} name={displayName} size={64} alt="" />
              {accountMeta}
            </div>
            <Link href="/profile#avatar" className="fxh-account-sheet-avatar" onClick={closeAccountMenus}>
              <CameraGlyph />
              <span>تغییر تصویر پروفایل</span>
            </Link>
            <nav className="fxh-sheet-nav" aria-label="حساب کاربری">
              <Link href="/profile" className="fxh-sheet-nav-link" onClick={closeAccountMenus}>
                <UserIcon size={18} />
                <span>پروفایل من</span>
              </Link>
              <Link href="/bookings" className="fxh-sheet-nav-link" onClick={closeAccountMenus}>
                <span>رزروهای من</span>
              </Link>
              <Link href="/wallet" className="fxh-sheet-nav-link" onClick={closeAccountMenus}>
                <span>کیف پول</span>
              </Link>
              <Link href="/dashboard" className="fxh-sheet-nav-link" onClick={closeAccountMenus}>
                <span>داشبورد</span>
              </Link>
            </nav>
            <div className="fxh-sheet-divider" aria-hidden="true" />
            {accountError ? (
              <p className="fxh-account-error" role="alert">{accountError}</p>
            ) : null}
            <button
              type="button"
              className="fxh-account-sheet-logout"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              {loggingOut ? "در حال خروج…" : "خروج از حساب"}
            </button>
          </div>
        </BottomSheet>
      ) : null}
    </header>
  );
}

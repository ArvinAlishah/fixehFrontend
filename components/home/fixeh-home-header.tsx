"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { useCartCount } from "@/lib/cart";
import { toPersianDigits } from "@/lib/jalali";
import { useIsMobile } from "@/lib/use-media-query";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import {
  BrandMark,
  ChevronDownIcon,
  HomeIcon,
  MenuIcon,
  MoonIcon,
  PlusIcon,
  ShoppingCartIcon,
  SunIcon,
  TrophyIcon,
  UserIcon,
  XIcon,
  ZapIcon,
} from "./fixeh-home-icons";

const MORE_LINKS = [
  { href: "/tournaments", label: "تورنمنت‌ها" },
  { href: "/coaches", label: "مربیان" },
  { href: "/marketplace", label: "بازارچه" },
  { href: "/panel", label: "پنل باشگاه" },
] as const;

type HeaderProps = {
  isDark: boolean;
  onToggleTheme: () => void;
  isSignedIn: boolean;
  onOpenFixsho: () => void;
};

export function FixehHomeHeader({ isDark, onToggleTheme, isSignedIn, onOpenFixsho }: HeaderProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const isMobile = useIsMobile();
  const moreRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const cartCount = useCartCount();
  const cartLabel = cartCount > 99 ? `${toPersianDigits(99)}+` : toPersianDigits(cartCount);

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
    menuButtonRef.current?.focus();
  }, []);

  const openDrawer = useCallback(() => {
    setDrawerOpen(true);
  }, []);

  useEffect(() => {
    if (!moreOpen) return;
    const handlePointer = (event: MouseEvent | TouchEvent) => {
      if (moreRef.current && !moreRef.current.contains(event.target as Node)) {
        setMoreOpen(false);
      }
    };
    const handleKey = (event: globalThis.KeyboardEvent) => {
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
    if (!drawerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusTimer = window.setTimeout(() => closeButtonRef.current?.focus(), 20);
    const handleKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeDrawer();
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKey);
    };
  }, [drawerOpen, closeDrawer]);

  const handleDrawerKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab") return;
    const root = drawerRef.current;
    if (!root) return;
    const focusables = root.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const handleDrawerFixsho = () => {
    setDrawerOpen(false);
    onOpenFixsho();
  };

  const handleSheetFixsho = () => {
    setSheetOpen(false);
    window.setTimeout(() => onOpenFixsho(), 0);
  };

  const profileHref = isSignedIn ? "/profile" : "/login?next=%2Fprofile";

  return (
    <header className="fxh-header">
      <div className="fxh-container fxh-header-inner">
        <Link href="/" className="fxh-brand" aria-label="فیکسه — صفحه اصلی">
          <BrandMark className="fxh-brand-mark" />
          <span className="fxh-brand-word">فیکسه</span>
        </Link>

        <nav className="fxh-nav" aria-label="ناوبری اصلی">
          <Link href="/" className="fxh-nav-pill fxh-nav-active" aria-current="page">
            <HomeIcon size={17} />
            <span>خانه</span>
          </Link>
          <Link href="/matches" className="fxh-nav-link">
            <TrophyIcon size={17} />
            <span>مسابقات</span>
          </Link>
          <Link href="/clubs" className="fxh-nav-cta">
            <PlusIcon size={17} />
            <span>رزرو زمین</span>
          </Link>
          <button type="button" className="fxh-nav-link" onClick={onOpenFixsho}>
            <ZapIcon size={17} />
            <span>فیکس‌شو</span>
          </button>
          <Link href="/profile" className="fxh-nav-link">
            <UserIcon size={17} />
            <span>پروفایل</span>
          </Link>
        </nav>

        <div className="fxh-header-actions">
          <div className="fxh-more" ref={moreRef}>
            <button
              type="button"
              className="fxh-more-btn"
              aria-haspopup="menu"
              aria-expanded={moreOpen}
              aria-controls="fxh-more-menu"
              onClick={() => setMoreOpen((open) => !open)}
            >
              <span>بیشتر</span>
              <ChevronDownIcon size={15} className={moreOpen ? "fxh-chevron-open" : undefined} />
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
            onClick={onToggleTheme}
          >
            {isDark ? <SunIcon size={18} /> : <MoonIcon size={18} />}
          </button>

          <Link href="/orders" className="fxh-icon-btn fxh-cart-btn" aria-label="سبد رزرو" title="سبد رزرو">
            <ShoppingCartIcon size={18} />
            {cartCount > 0 ? (
              <span className="fxh-cart-badge" aria-hidden="true">
                {cartLabel}
              </span>
            ) : null}
          </Link>

          <Link href={isSignedIn ? "/profile" : "/login"} className="fxh-login-btn">
            {isSignedIn ? "پروفایل" : "ورود / ثبت‌نام"}
          </Link>

          <button
            type="button"
            className="fxh-mobile-more"
            aria-haspopup="dialog"
            aria-expanded={sheetOpen}
            onClick={() => setSheetOpen(true)}
          >
            بیشتر
          </button>

          <button
            ref={menuButtonRef}
            type="button"
            className="fxh-icon-btn fxh-menu-btn"
            aria-label="باز کردن منو"
            aria-expanded={drawerOpen}
            aria-controls="fxh-mobile-drawer"
            onClick={openDrawer}
          >
            <MenuIcon size={20} />
          </button>
        </div>
      </div>

      {isMobile && sheetOpen ? (
        <BottomSheet open onClose={() => setSheetOpen(false)} title="منو">
          <nav className="fxh-sheet-nav" aria-label="ناوبری موبایل">
            <Link href="/" className="fxh-sheet-nav-link is-active" aria-current="page" onClick={() => setSheetOpen(false)}>
              <HomeIcon size={18} />
              <span>خانه</span>
            </Link>
            <Link href="/matches" className="fxh-sheet-nav-link" onClick={() => setSheetOpen(false)}>
              <TrophyIcon size={18} />
              <span>مسابقات</span>
            </Link>
            <Link href="/clubs" className="fxh-sheet-nav-link fxh-sheet-nav-cta" onClick={() => setSheetOpen(false)}>
              <PlusIcon size={18} />
              <span>رزرو زمین</span>
            </Link>
            <button type="button" className="fxh-sheet-nav-link" onClick={handleSheetFixsho}>
              <ZapIcon size={18} />
              <span>فیکس‌شو</span>
            </button>
            <Link href="/coaches" className="fxh-sheet-nav-link" onClick={() => setSheetOpen(false)}>
              <span>مربیان</span>
            </Link>
            <Link href={profileHref} className="fxh-sheet-nav-link" onClick={() => setSheetOpen(false)}>
              <UserIcon size={18} />
              <span>پروفایل</span>
            </Link>

            <div className="fxh-sheet-divider" aria-hidden="true" />

            {MORE_LINKS.map((item) => (
              <Link key={item.href} href={item.href} className="fxh-sheet-nav-link" onClick={() => setSheetOpen(false)}>
                <span>{item.label}</span>
              </Link>
            ))}

            <div className="fxh-sheet-divider" aria-hidden="true" />

            <Link href="/orders" className="fxh-sheet-nav-link" onClick={() => setSheetOpen(false)}>
              <ShoppingCartIcon size={18} />
              <span>سبد رزرو</span>
            </Link>
            <Link href={isSignedIn ? "/profile" : "/login"} className="fxh-sheet-login" onClick={() => setSheetOpen(false)}>
              {isSignedIn ? "پروفایل" : "ورود / ثبت‌نام"}
            </Link>
          </nav>
        </BottomSheet>
      ) : null}

      {drawerOpen && typeof document !== "undefined"
        ? createPortal(
            <div className="fxh-portal fxh-drawer-backdrop" onClick={closeDrawer}>
          <div
            id="fxh-mobile-drawer"
            ref={drawerRef}
            className="fxh-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="منوی اصلی"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={handleDrawerKeyDown}
          >
            <div className="fxh-drawer-head">
              <Link href="/" className="fxh-brand" aria-label="فیکسه — صفحه اصلی" onClick={() => setDrawerOpen(false)}>
                <BrandMark className="fxh-brand-mark" />
                <span className="fxh-brand-word">فیکسه</span>
              </Link>
              <button
                ref={closeButtonRef}
                type="button"
                className="fxh-icon-btn"
                aria-label="بستن منو"
                onClick={closeDrawer}
              >
                <XIcon size={20} />
              </button>
            </div>

            <nav className="fxh-drawer-nav" aria-label="ناوبری موبایل">
              <Link href="/" className="fxh-drawer-link fxh-drawer-link-active" aria-current="page" onClick={closeDrawer}>
                <HomeIcon size={18} />
                <span>خانه</span>
              </Link>
              <Link href="/matches" className="fxh-drawer-link" onClick={closeDrawer}>
                <TrophyIcon size={18} />
                <span>مسابقات</span>
              </Link>
              <Link href="/clubs" className="fxh-drawer-link fxh-drawer-cta" onClick={closeDrawer}>
                <PlusIcon size={18} />
                <span>رزرو زمین</span>
              </Link>
              <button type="button" className="fxh-drawer-link" onClick={handleDrawerFixsho}>
                <ZapIcon size={18} />
                <span>فیکس‌شو</span>
              </button>
              <Link href="/profile" className="fxh-drawer-link" onClick={closeDrawer}>
                <UserIcon size={18} />
                <span>پروفایل</span>
              </Link>

              <div className="fxh-drawer-divider" aria-hidden="true" />

              {MORE_LINKS.map((item) => (
                <Link key={item.href} href={item.href} className="fxh-drawer-link" onClick={closeDrawer}>
                  <span>{item.label}</span>
                </Link>
              ))}

              <div className="fxh-drawer-divider" aria-hidden="true" />

              <Link href="/orders" className="fxh-drawer-link" onClick={closeDrawer}>
                <ShoppingCartIcon size={18} />
                <span>سبد رزرو</span>
              </Link>
            </nav>

            <div className="fxh-drawer-foot">
              <Link
                href={isSignedIn ? "/profile" : "/login"}
                className="fxh-drawer-login"
                onClick={() => setDrawerOpen(false)}
              >
                {isSignedIn ? "پروفایل" : "ورود / ثبت‌نام"}
              </Link>
            </div>
          </div>
        </div>,
            document.body
          )
        : null}
    </header>
  );
}

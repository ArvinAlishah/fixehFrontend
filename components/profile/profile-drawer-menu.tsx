"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { LogoutButton } from "@/components/logout-button";
import "./profile-drawer.css";

export type DrawerView = "edit" | "wallet" | "password" | "privacy" | "favorites";
export type DrawerTab = "bookings" | "matches" | "orders";

type ProfileDrawerMenuProps = {
  open: boolean;
  onClose: () => void;
  onSelectView: (view: DrawerView) => void;
  onSelectTab: (tab: DrawerTab) => void;
  canManageClub?: boolean;
};

type DrawerIconName =
  | "edit"
  | "wallet"
  | "lock"
  | "eye"
  | "shield"
  | "calendar"
  | "trophy"
  | "receipt"
  | "heart"
  | "book"
  | "headset"
  | "file"
  | "chevron"
  | "close";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const EXIT_MS = 180;

const ICON_PATHS: Record<DrawerIconName, ReactNode> = {
  edit: (
    <>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </>
  ),
  wallet: (
    <>
      <path d="M20 7H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1V9a2 2 0 0 0-1-2Z" />
      <path d="M16 13h.01" />
      <path d="M3 9V7a2 2 0 0 1 2-2h12" />
    </>
  ),
  lock: (
    <>
      <rect x="4" y="10" width="16" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </>
  ),
  eye: (
    <>
      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3 5 6v5c0 4.4 3 8.4 7 10 4-1.6 7-5.6 7-10V6Z" />
      <path d="m9 12 2 2 4-4" />
    </>
  ),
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
  receipt: (
    <>
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2Z" />
      <path d="M9 8h6M9 12h6" />
    </>
  ),
  heart: (
    <path d="M20.8 5.6a5 5 0 0 0-7.1 0L12 7.3l-1.7-1.7a5 5 0 0 0-7.1 7.1L12 21l8.8-8.3a5 5 0 0 0 0-7.1Z" />
  ),
  book: (
    <>
      <path d="M4 5a2 2 0 0 1 2-2h14v18H6a2 2 0 0 1-2-2Z" />
      <path d="M4 17h16M8 7h8" />
    </>
  ),
  headset: (
    <>
      <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
      <path d="M4 14h3v5H5a2 2 0 0 1-2-2v-1a2 2 0 0 1 2-2ZM20 14h-3v5h1a2 2 0 0 0 2-2v-1a2 2 0 0 0-2-2Z" />
    </>
  ),
  file: (
    <>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
      <path d="M14 3v5h5M9 13h6M9 17h4" />
    </>
  ),
  chevron: <path d="m14 6-6 6 6 6" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
};

function DrawerIcon({ name, className }: { name: DrawerIconName; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ICON_PATHS[name]}
    </svg>
  );
}

export function ProfileDrawerMenu({ open, onClose, onSelectView, onSelectTab, canManageClub }: ProfileDrawerMenuProps) {
  const panelRef = useRef<HTMLElement>(null);
  const lastActiveRef = useRef<HTMLElement | null>(null);
  const [mounted, setMounted] = useState(false);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (open) {
      const active = document.activeElement;
      lastActiveRef.current = active instanceof HTMLElement ? active : null;
      setMounted(true);
      const raf = requestAnimationFrame(() => setEntered(true));
      return () => cancelAnimationFrame(raf);
    }
    setEntered(false);
    const timer = window.setTimeout(() => setMounted(false), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (open || !mounted) return;
    const previous = lastActiveRef.current;
    lastActiveRef.current = null;
    if (previous && previous !== document.body && document.contains(previous)) {
      previous.focus({ preventScroll: true });
    }
  }, [open, mounted]);

  useEffect(() => {
    if (!open || !mounted) return;
    const panel = panelRef.current;
    if (!panel) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const raf = requestAnimationFrame(() => {
      const closeButton = panel.querySelector<HTMLElement>("[data-drawer-close]");
      (closeButton ?? panel).focus({ preventScroll: true });
    });
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const focusables = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (element) => element.getClientRects().length > 0,
      );
      if (focusables.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, mounted, onClose]);

  if (!mounted || typeof document === "undefined") return null;
  const state = entered ? "open" : "closed";

  return createPortal(
    <div className="pd-root" data-state={state}>
      <div
        className="pd-backdrop"
        aria-hidden="true"
        onPointerDown={(event) => {
          event.preventDefault();
          onClose();
        }}
      />
      <aside
        ref={panelRef}
        id="profile-drawer"
        className="pd-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-drawer-title"
        tabIndex={-1}
      >
        <header className="pd-head">
          <div className="pd-head-text">
            <p className="pd-eyebrow">فیکسه · حساب من</p>
            <h2 id="profile-drawer-title" className="pd-title">
              منوی حساب کاربری
            </h2>
          </div>
          <button type="button" className="pd-close" aria-label="بستن منو" data-drawer-close onClick={onClose}>
            <DrawerIcon name="close" />
          </button>
        </header>

        <nav className="pd-nav" aria-label="منوی تنظیمات و حساب کاربری">
          <section className="pd-section" aria-labelledby="pd-section-account">
            <h3 id="pd-section-account" className="pd-section-title">
              حساب کاربری
            </h3>
            <ul className="pd-list">
              <li>
                <button type="button" className="pd-item" onClick={() => onSelectView("edit")}>
                  <span className="pd-item-icon" aria-hidden="true">
                    <DrawerIcon name="edit" />
                  </span>
                  <span className="pd-item-label">ویرایش پروفایل</span>
                  <span className="pd-item-chevron" aria-hidden="true">
                    <DrawerIcon name="chevron" />
                  </span>
                </button>
              </li>
              <li>
                <button type="button" className="pd-item" onClick={() => onSelectView("wallet")}>
                  <span className="pd-item-icon" aria-hidden="true">
                    <DrawerIcon name="wallet" />
                  </span>
                  <span className="pd-item-label">کیف پول و تراکنش‌ها</span>
                  <span className="pd-item-chevron" aria-hidden="true">
                    <DrawerIcon name="chevron" />
                  </span>
                </button>
              </li>
              <li>
                <button type="button" className="pd-item" onClick={() => onSelectView("password")}>
                  <span className="pd-item-icon" aria-hidden="true">
                    <DrawerIcon name="lock" />
                  </span>
                  <span className="pd-item-label">امنیت و رمز عبور</span>
                  <span className="pd-item-chevron" aria-hidden="true">
                    <DrawerIcon name="chevron" />
                  </span>
                </button>
              </li>
              <li>
                <button type="button" className="pd-item" onClick={() => onSelectView("privacy")}>
                  <span className="pd-item-icon" aria-hidden="true">
                    <DrawerIcon name="eye" />
                  </span>
                  <span className="pd-item-label">حریم خصوصی (پروفایل خصوصی/عمومی)</span>
                  <span className="pd-item-chevron" aria-hidden="true">
                    <DrawerIcon name="chevron" />
                  </span>
                </button>
              </li>
              {canManageClub ? (
                <li>
                  <Link href="/panel" className="pd-item" onClick={onClose}>
                    <span className="pd-item-icon" aria-hidden="true">
                      <DrawerIcon name="shield" />
                    </span>
                    <span className="pd-item-label">پنل باشگاه</span>
                    <span className="pd-item-chevron" aria-hidden="true">
                      <DrawerIcon name="chevron" />
                    </span>
                  </Link>
                </li>
              ) : null}
            </ul>
          </section>

          <section className="pd-section" aria-labelledby="pd-section-activity">
            <h3 id="pd-section-activity" className="pd-section-title">
              فعالیت‌های من
            </h3>
            <ul className="pd-list">
              <li>
                <button type="button" className="pd-item" onClick={() => onSelectTab("bookings")}>
                  <span className="pd-item-icon" aria-hidden="true">
                    <DrawerIcon name="calendar" />
                  </span>
                  <span className="pd-item-label">رزروهای من</span>
                  <span className="pd-item-chevron" aria-hidden="true">
                    <DrawerIcon name="chevron" />
                  </span>
                </button>
              </li>
              <li>
                <button type="button" className="pd-item" onClick={() => onSelectTab("matches")}>
                  <span className="pd-item-icon" aria-hidden="true">
                    <DrawerIcon name="trophy" />
                  </span>
                  <span className="pd-item-label">مسابقات و آمار</span>
                  <span className="pd-item-chevron" aria-hidden="true">
                    <DrawerIcon name="chevron" />
                  </span>
                </button>
              </li>
              <li>
                <button type="button" className="pd-item" onClick={() => onSelectTab("orders")}>
                  <span className="pd-item-icon" aria-hidden="true">
                    <DrawerIcon name="receipt" />
                  </span>
                  <span className="pd-item-label">سفارش‌ها</span>
                  <span className="pd-item-chevron" aria-hidden="true">
                    <DrawerIcon name="chevron" />
                  </span>
                </button>
              </li>
              <li>
                <button type="button" className="pd-item" onClick={() => onSelectView("favorites")}>
                  <span className="pd-item-icon" aria-hidden="true">
                    <DrawerIcon name="heart" />
                  </span>
                  <span className="pd-item-label">علاقه‌مندی‌ها</span>
                  <span className="pd-item-chevron" aria-hidden="true">
                    <DrawerIcon name="chevron" />
                  </span>
                </button>
              </li>
            </ul>
          </section>

          <section className="pd-section" aria-labelledby="pd-section-support">
            <h3 id="pd-section-support" className="pd-section-title">
              پشتیبانی و اطلاعات
            </h3>
            <ul className="pd-list">
              <li>
                <Link href="/clubs" className="pd-item" onClick={onClose}>
                  <span className="pd-item-icon" aria-hidden="true">
                    <DrawerIcon name="book" />
                  </span>
                  <span className="pd-item-label">راهنمای رزرو</span>
                  <span className="pd-item-chevron" aria-hidden="true">
                    <DrawerIcon name="chevron" />
                  </span>
                </Link>
              </li>
              <li>
                <Link href="/support" className="pd-item" onClick={onClose}>
                  <span className="pd-item-icon" aria-hidden="true">
                    <DrawerIcon name="headset" />
                  </span>
                  <span className="pd-item-label">پشتیبانی و ثبت بازخورد</span>
                  <span className="pd-item-chevron" aria-hidden="true">
                    <DrawerIcon name="chevron" />
                  </span>
                </Link>
              </li>
              <li>
                <Link href="/support" className="pd-item" onClick={onClose}>
                  <span className="pd-item-icon" aria-hidden="true">
                    <DrawerIcon name="file" />
                  </span>
                  <span className="pd-item-label">قوانین و مقررات</span>
                  <span className="pd-item-chevron" aria-hidden="true">
                    <DrawerIcon name="chevron" />
                  </span>
                </Link>
              </li>
            </ul>
          </section>

          <section className="pd-section pd-section-logout" aria-labelledby="pd-section-logout">
            <h3 id="pd-section-logout" className="pd-section-title">
              خروج
            </h3>
            <div className="pd-logout">
              <LogoutButton />
            </div>
          </section>
        </nav>
      </aside>
    </div>,
    document.body,
  );
}

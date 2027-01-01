"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BrandMark, Icon } from "@/components/shell/icons";
import type { IconName } from "@/components/shell/nav-config";
import { ThemeToggle } from "@/components/theme-toggle";
import { applyTheme, useIsDark } from "@/lib/use-theme";
import { Notice } from "@/components/notice";

type AdminNavItem = { href: string; label: string; icon: IconName; exact?: boolean };
type AdminNavGroup = { id: string; label: string; icon: IconName; items: AdminNavItem[] };

// پنل ادمین کاملاً جدا از ناوبری کاربری است؛ گروه‌بندی بر اساس حوزه کاری مدیر
const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: "overview",
    label: "نمای کلی",
    icon: "grid",
    items: [{ href: "/admin", label: "داشبورد", icon: "grid", exact: true }],
  },
  {
    id: "collection",
    label: "کاربران و مجموعه‌ها",
    icon: "users",
    items: [
      { href: "/admin/users", label: "کاربران", icon: "user" },
      { href: "/admin/clubs", label: "باشگاه‌ها و زمین‌ها", icon: "store" },
      { href: "/admin/coaches", label: "مربیان", icon: "activity" },
      { href: "/admin/kyc", label: "احراز هویت", icon: "shield" },
    ],
  },
  {
    id: "sports",
    label: "عملیات ورزشی",
    icon: "trophy",
    items: [
      { href: "/admin/bookings", label: "رزروها", icon: "calendar" },
      { href: "/admin/matches", label: "مچ‌ها", icon: "users" },
      { href: "/admin/tournaments", label: "تورنمنت‌ها", icon: "trophy" },
      { href: "/admin/sports", label: "مدیریت ورزش‌ها", icon: "activity" },
      { href: "/admin/time-slots", label: "گروه‌های زمانی", icon: "calendar" },
      { href: "/admin/courts", label: "مدیریت زمین‌ها", icon: "court" },
    ],
  },
  {
    id: "finance",
    label: "مدیریت مالی",
    icon: "wallet",
    items: [
      { href: "/admin/orders", label: "سفارش‌ها", icon: "bag" },
      { href: "/admin/withdrawals", label: "درخواست‌های برداشت", icon: "wallet" },
    ],
  },
  {
    id: "content",
    label: "مدیریت محتوا",
    icon: "grid",
    items: [
      { href: "/admin/requests", label: "درخواست‌ها و تأییدها", icon: "shield" },
      { href: "/admin/revisions", label: "ویرایش آگهی‌ها", icon: "grid" },
      { href: "/admin/slides", label: "اسلایدر صفحه اصلی", icon: "grid" },
      { href: "/admin/footer", label: "مدیریت پابرگ", icon: "grid" },
      { href: "/admin/feedback", label: "بازخوردها و نظرات", icon: "help" },
    ],
  },
  {
    id: "geo",
    label: "تنظیمات جغرافیایی",
    icon: "globe",
    items: [{ href: "/admin/locations", label: "استان‌ها و شهرها", icon: "globe" }],
  },
  {
    id: "governance",
    label: "نظارت و گزارش‌ها",
    icon: "clock",
    items: [{ href: "/admin/audit", label: "گزارش اقدامات (Audit)", icon: "clock" }],
  },
];

const ALL_ITEMS = ADMIN_NAV_GROUPS.flatMap((group) =>
  group.items.map((item) => ({ ...item, groupLabel: group.label })),
);

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isDark = useIsDark();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const sidebarRef = useRef<HTMLElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    setCollapsed((previous) => {
      const activeGroup = ADMIN_NAV_GROUPS.find((group) =>
        group.items.some((item) =>
          item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`),
        ),
      );
      if (!activeGroup || !previous[activeGroup.id]) return previous;
      return { ...previous, [activeGroup.id]: false };
    });
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const sidebar = sidebarRef.current;
    const focusableSelector =
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const getFocusable = () =>
      sidebar
        ? Array.from(sidebar.querySelectorAll<HTMLElement>(focusableSelector)).filter(
            (element) => element.getClientRects().length > 0 && !element.hasAttribute("hidden"),
          )
        : [];
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const closeButton = sidebar?.querySelector<HTMLElement>(".sidebar-close");
    (closeButton ?? getFocusable()[0] ?? sidebar)?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const items = getFocusable();
      if (items.length === 0) {
        event.preventDefault();
        sidebar?.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const focusOutside = !sidebar?.contains(document.activeElement);
      if (event.shiftKey && (document.activeElement === first || focusOutside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || focusOutside)) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
      if (previouslyFocused && document.contains(previouslyFocused)) previouslyFocused.focus();
      else menuButtonRef.current?.focus();
    };
  }, [open]);

  async function logout() {
    setLoggingOut(true);
    setLogoutError(null);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", cache: "no-store" });
      if (!response.ok) throw new Error("خروج از حساب انجام نشد. دوباره تلاش کنید.");
      window.location.replace("/");
    } catch (caught) {
      setLogoutError(caught instanceof Error ? caught.message : "خروج از حساب انجام نشد.");
      setLoggingOut(false);
    }
  }

  const active = (item: AdminNavItem) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
  const current = ALL_ITEMS.find(active);

  return (
    <div className="admin-shell">
      <div className="shell-overlay" data-open={open} onClick={() => setOpen(false)} aria-hidden="true" />
      <aside ref={sidebarRef} id="sidebar" className="sidebar" data-open={open} aria-label="منوی پنل مدیریت" tabIndex={-1}>
        <div className="sidebar-top">
          <div className="sidebar-brand-row">
            <Link href="/admin" className="brand brand-lg">
              <BrandMark />
              <span className="brand-text">
                <span className="brand-name">فیکسه <i className="brand-dot" /></span>
                <span className="brand-sub">پنل مدیریت سایت</span>
              </span>
            </Link>
            <button type="button" className="icon-btn sidebar-close" onClick={() => setOpen(false)} aria-label="بستن منو"><Icon name="close" /></button>
          </div>
          <p className="admin-sidebar-tag">فضای کاری مدیر • ثبت اقدامات حساس فعال است</p>
          <nav className="nav-list admin-nav-groups" aria-label="بخش‌های مدیریت">
            {ADMIN_NAV_GROUPS.map((group) => {
              const isCollapsed = Boolean(collapsed[group.id]);
              const groupActive = group.items.some(active);
              const listId = `admin-nav-${group.id}`;
              return (
                <div key={group.id} className="admin-nav-group" data-active={groupActive ? "true" : "false"}>
                  {group.items.length === 1 ? (
                    <Link
                      href={group.items[0].href}
                      className="nav-link admin-group-single"
                      aria-current={active(group.items[0]) ? "page" : undefined}
                    >
                      <span className="nav-link-label">
                        <Icon name={group.items[0].icon} />
                        <span>{group.items[0].label}</span>
                      </span>
                    </Link>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="admin-group-toggle"
                        aria-expanded={!isCollapsed}
                        aria-controls={listId}
                        onClick={() =>
                          setCollapsed((previous) => ({ ...previous, [group.id]: !previous[group.id] }))
                        }
                      >
                        <span className="admin-group-label">
                          <Icon name={group.icon} size={16} />
                          <span>{group.label}</span>
                        </span>
                        <span className="admin-group-chevron" data-collapsed={isCollapsed ? "true" : "false"} aria-hidden="true">
                          <Icon name="plus" size={14} />
                        </span>
                      </button>
                      <div id={listId} className="admin-nav-group-items" hidden={isCollapsed}>
                        {group.items.map((item) => (
                          <Link
                            key={item.href}
                            href={item.href}
                            className="nav-link"
                            aria-current={active(item) ? "page" : undefined}
                          >
                            <span className="nav-link-label"><Icon name={item.icon} /><span>{item.label}</span></span>
                          </Link>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </nav>
        </div>
        <div className="sidebar-bottom">
          <div className="seg" role="group" aria-label="حالت نمایش">
            <button type="button" className="seg-btn" aria-pressed={!isDark} onClick={() => applyTheme(false)}><Icon name="sun" size={16} /><span>روشن</span></button>
            <button type="button" className="seg-btn" aria-pressed={isDark} onClick={() => applyTheme(true)}><Icon name="moon" size={16} /><span>تاریک</span></button>
          </div>
          <Link href="/" className="btn btn-ghost btn-block">بازگشت به سایت</Link>
          {logoutError ? <Notice tone="error">{logoutError}</Notice> : null}
          <button type="button" className="btn btn-ghost btn-block" onClick={logout} disabled={loggingOut}>
            <Icon name="logout" size={18} />{loggingOut ? "در حال خروج…" : "خروج از حساب"}
          </button>
        </div>
      </aside>

      <div className="shell-col">
        <header className="app-header">
          <div className="app-header-inner">
            <div className="app-header-start">
              <button ref={menuButtonRef} type="button" className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label="باز کردن منو" aria-controls="sidebar" aria-expanded={open}><Icon name="menu" /></button>
              <div className="app-header-titles" style={{ display: "block" }}>
                <p className="app-header-title">{current?.label ?? "پنل مدیریت"}</p>
                <p className="app-header-subtitle">{current?.groupLabel ?? "کنسول مدیریت فیکسه"}</p>
              </div>
            </div>
            <div className="app-header-actions"><ThemeToggle /></div>
          </div>
        </header>
        <div className="shell-content" key={pathname}>{children}</div>
      </div>
    </div>
  );
}

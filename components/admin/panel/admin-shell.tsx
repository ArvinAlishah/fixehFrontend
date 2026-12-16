"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { BrandMark, Icon } from "@/components/shell/icons";
import type { IconName } from "@/components/shell/nav-config";
import { ThemeToggle } from "@/components/theme-toggle";
import { applyTheme, useIsDark } from "@/lib/use-theme";

type AdminNavItem = { href: string; label: string; icon: IconName; exact?: boolean };

// پنل ادمین کاملاً جدا از ناوبری کاربری است
const ADMIN_NAV: AdminNavItem[] = [
  { href: "/admin", label: "داشبورد", icon: "grid", exact: true },
  { href: "/admin/requests", label: "درخواست‌ها و تأییدها", icon: "shield" },
  { href: "/admin/users", label: "کاربران", icon: "user" },
  { href: "/admin/bookings", label: "رزروها", icon: "calendar" },
  { href: "/admin/matches", label: "مچ‌ها", icon: "users" },
  { href: "/admin/tournaments", label: "تورنمنت‌ها", icon: "trophy" },
  { href: "/admin/coaches", label: "مربیان", icon: "activity" },
  { href: "/admin/clubs", label: "باشگاه‌ها و زمین‌ها", icon: "store" },
  { href: "/admin/withdrawals", label: "درخواست‌های برداشت", icon: "wallet" },
  { href: "/admin/feedback", label: "بازخوردها", icon: "help" },
  { href: "/admin/external-sources", label: "منابع خارجی", icon: "globe" },
  { href: "/admin/slides", label: "اسلایدر صفحه اصلی", icon: "grid" },
  { href: "/admin/ai", label: "کلید هوش مصنوعی", icon: "shield" },
  { href: "/admin/audit", label: "گزارش اقدامات (Audit)", icon: "clock" },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isDark = useIsDark();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  async function logout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  const active = (item: AdminNavItem) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));
  const current = ADMIN_NAV.find(active);

  return (
    <div className="shell">
      <div className="shell-overlay" data-open={open} onClick={() => setOpen(false)} aria-hidden="true" />
      <aside id="sidebar" className="sidebar" data-open={open} aria-label="منوی پنل مدیریت">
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
          <p className="admin-sidebar-tag">حالت مدیر • همه‌ی اقدامات ثبت می‌شود</p>
          <nav className="nav-list" aria-label="بخش‌های مدیریت">
            {ADMIN_NAV.map((item) => (
              <Link key={item.href} href={item.href} className="nav-link" aria-current={active(item) ? "page" : undefined}>
                <span className="nav-link-label"><Icon name={item.icon} /><span>{item.label}</span></span>
              </Link>
            ))}
          </nav>
        </div>
        <div className="sidebar-bottom">
          <div className="seg" role="group" aria-label="حالت نمایش">
            <button type="button" className="seg-btn" aria-pressed={!isDark} onClick={() => applyTheme(false)}><Icon name="sun" size={16} /><span>روشن</span></button>
            <button type="button" className="seg-btn" aria-pressed={isDark} onClick={() => applyTheme(true)}><Icon name="moon" size={16} /><span>تاریک</span></button>
          </div>
          <Link href="/" className="btn btn-ghost btn-block">بازگشت به سایت</Link>
          <button type="button" className="btn btn-ghost btn-block" onClick={logout} disabled={loggingOut}>
            <Icon name="logout" size={18} />{loggingOut ? "در حال خروج…" : "خروج از حساب"}
          </button>
        </div>
      </aside>

      <div className="shell-col">
        <header className="app-header">
          <div className="app-header-inner">
            <div className="app-header-start">
              <button type="button" className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label="باز کردن منو" aria-controls="sidebar"><Icon name="menu" /></button>
              <div className="app-header-titles" style={{ display: "block" }}>
                <p className="app-header-title">{current?.label ?? "پنل مدیریت"}</p>
                <p className="app-header-subtitle">کنسول مدیریت فیکسه</p>
              </div>
            </div>
            <div className="app-header-actions"><ThemeToggle /></div>
          </div>
        </header>
        <main id="main" className="shell-main">
          <div className="shell-content" key={pathname}>{children}</div>
        </main>
      </div>
    </div>
  );
}

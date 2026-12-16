"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { BrandMark, Icon } from "./icons";
import { MAIN_NAV, MANAGE_NAV, isActive, type NavItem } from "./nav-config";
import { applyTheme, useIsDark } from "@/lib/use-theme";

type SidebarProps = { isSignedIn: boolean; open: boolean; onClose: () => void };

function NavLink({ item, pathname }: { item: NavItem; pathname: string }) {
  const active = isActive(pathname, item);
  return (
    <Link href={item.href} className="nav-link" aria-current={active ? "page" : undefined}>
      <span className="nav-link-label">
        <Icon name={item.icon} />
        <span>{item.label}</span>
      </span>
      {item.badge ? <span className="nav-badge">{item.badge}</span> : null}
    </Link>
  );
}

export function Sidebar({ isSignedIn, open, onClose }: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const isDark = useIsDark();
  const [loggingOut, setLoggingOut] = useState(false);

  const items = MAIN_NAV.filter((item) => !item.auth || isSignedIn);

  async function logout() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
    setLoggingOut(false);
  }

  return (
    <aside id="sidebar" className="sidebar" data-open={open} aria-label="منوی اصلی">
      <div className="sidebar-top">
        <div className="sidebar-brand-row">
          <Link href="/" className="brand brand-lg" title="بازگشت به صفحه اصلی فیکسه">
            <BrandMark />
            <span className="brand-text">
              <span className="brand-name">
                فیکسه <i className="brand-dot" />
              </span>
              <span className="brand-sub">صفحه اصلی و رزرو آنلاین</span>
            </span>
          </Link>
          <button type="button" className="icon-btn sidebar-close" onClick={onClose} aria-label="بستن منو">
            <Icon name="close" />
          </button>
        </div>

        <nav className="nav-list" aria-label="منوی اصلی وب‌اپلیکیشن">
          {items.map((item) => (
            <NavLink key={item.href} item={item} pathname={pathname} />
          ))}
          <p className="nav-section">مدیریت</p>
          {MANAGE_NAV.map((item) => (
            <NavLink key={item.href} item={item} pathname={pathname} />
          ))}
        </nav>
      </div>

      <div className="sidebar-bottom">
        <div className="seg" role="group" aria-label="حالت نمایش">
          <button type="button" className="seg-btn" aria-pressed={!isDark} onClick={() => applyTheme(false)}>
            <Icon name="sun" size={16} />
            <span>روشن</span>
          </button>
          <button type="button" className="seg-btn" aria-pressed={isDark} onClick={() => applyTheme(true)}>
            <Icon name="moon" size={16} />
            <span>تاریک</span>
          </button>
        </div>

        <div className="account-card">
          {isSignedIn ? (
            <>
              <span className="account-pill">
                <i className="brand-dot" /> حساب کاربری فعال
              </span>
              <p className="account-hint">برای امنیت بیشتر پس از استفاده از دستگاه‌های مشترک خارج شوید.</p>
              <button type="button" className="btn btn-ghost btn-block" onClick={logout} disabled={loggingOut}>
                <Icon name="logout" size={18} />
                {loggingOut ? "در حال خروج…" : "خروج از حساب"}
              </button>
            </>
          ) : (
            <>
              <p className="account-title">به فیکسه خوش آمدید</p>
              <p className="account-hint">برای رزرو زمین و تقسیم دنگ وارد شوید یا ثبت‌نام کنید.</p>
              <div className="account-actions">
                <Link href="/login" className="btn btn-ghost">ورود</Link>
                <Link href="/register" className="btn btn-primary">ثبت‌نام</Link>
              </div>
            </>
          )}
        </div>
      </div>
    </aside>
  );
}

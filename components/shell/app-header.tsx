"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";
import { metaFor } from "./nav-config";
import { NotificationBell } from "./notification-bell";
import { ThemeToggle } from "../theme-toggle";

export function AppHeader({ isSignedIn, onOpenMenu }: { isSignedIn: boolean; onOpenMenu: () => void }) {
  const pathname = usePathname();
  const meta = metaFor(pathname);

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <div className="app-header-start">
          <button type="button" className="icon-btn menu-btn" onClick={onOpenMenu} aria-label="باز کردن منو" aria-controls="sidebar">
            <Icon name="menu" />
          </button>
          <Link href="/" className="header-brand-mobile">
            فیکسه <i className="brand-dot" />
          </Link>
          <div className="app-header-titles">
            <p className="app-header-title">{meta.title}</p>
            <p className="app-header-subtitle">{meta.subtitle}</p>
          </div>
        </div>
        <div className="app-header-actions">
          {isSignedIn ? <NotificationBell /> : null}
          <ThemeToggle />
          <Link href="/clubs" className="btn btn-brand header-cta">
            <Icon name="plus" size={18} />
            <span>رزرو زمین</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

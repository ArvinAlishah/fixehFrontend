"use client";

import Link from "next/link";
import { NotificationBell } from "./notification-bell";
import { ThemeToggle } from "@/components/theme-toggle";

export function TopBar({ isSignedIn }: { isSignedIn: boolean }) {
  return (
    <header className="top-bar">
      <div className="top-bar-inner">
        <Link href="/" className="top-bar-brand" aria-label="فیکسه — صفحه اصلی">
          <span className="top-bar-badge" aria-hidden="true">
            ف
          </span>
          <span className="top-bar-name">فیکسه</span>
        </Link>
        <div className="top-bar-actions">
          <ThemeToggle />
          <NotificationBell isSignedIn={isSignedIn} />
        </div>
      </div>
    </header>
  );
}

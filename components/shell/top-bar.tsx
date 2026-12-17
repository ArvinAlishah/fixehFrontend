"use client";

import Link from "next/link";
import { BrandMark } from "./icons";
import { NotificationBell } from "./notification-bell";
import { ThemeToggle } from "@/components/theme-toggle";

// نوار بالایی زمینه‌ای: نشان برند در راست، زنگ اعلان‌ها و کلید تم در چپ؛ هیچ منوی همبرگری ندارد.
export function TopBar({ isSignedIn }: { isSignedIn: boolean }) {
  return (
    <header className="top-bar">
      <div className="top-bar-inner">
        <Link href="/" className="top-bar-brand" aria-label="فیکسه — صفحه اصلی">
          <BrandMark />
        </Link>
        <div className="top-bar-actions">
          <NotificationBell isSignedIn={isSignedIn} />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { BottomNav } from "./bottom-nav";
import { AppHeader } from "./app-header";
import { BrandMark } from "./icons";
import { Sidebar } from "./sidebar";
import { ThemeToggle } from "../theme-toggle";
import "./shell.css";

// صفحه‌های ورود و ثبت‌نام بدون سایدبار نمایش داده می‌شوند.
const BARE_PREFIXES = ["/login", "/register"];

export function AppShell({ isSignedIn, children }: { isSignedIn: boolean; children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const bare = BARE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  // با تغییر مسیر، منوی موبایل بسته می‌شود.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  // پنل مدیریت پوسته‌ی مخصوص خودش را دارد (app/admin/layout.tsx)
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return <>{children}</>;

  if (bare) {
    return (
      <div className="bare-shell">
        <div className="bare-top">
          <Link href="/" className="brand">
            <BrandMark />
            <span>فیکسه</span>
          </Link>
          <ThemeToggle />
        </div>
        <main id="main" className="bare-main">
          {children}
        </main>
      </div>
    );
  }

  return (
    <div className="shell">
      <div className="shell-overlay" data-open={open} onClick={() => setOpen(false)} aria-hidden="true" />
      <Sidebar isSignedIn={isSignedIn} open={open} onClose={() => setOpen(false)} />
      <div className="shell-col">
        <AppHeader isSignedIn={isSignedIn} onOpenMenu={() => setOpen(true)} />
        <main id="main" className="shell-main">
          <div className="shell-content" key={pathname}>
            {children}
          </div>
        </main>
      </div>
      <BottomNav isSignedIn={isSignedIn} />
    </div>
  );
}

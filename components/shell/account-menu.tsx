"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import useSWR from "swr";
import { Icon } from "./icons";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import { toPersianDigits } from "@/lib/jalali";
import type { Profile } from "@/lib/profile";

const ACCOUNT_LINKS = [
  { href: "/profile", label: "پروفایل من", icon: "user" as const },
  { href: "/dashboard", label: "داشبورد من", icon: "grid" as const },
  { href: "/bookings", label: "رزروهای من", icon: "calendar" as const },
  { href: "/orders", label: "سفارش‌ها", icon: "bag" as const },
  { href: "/wallet", label: "کیف پول", icon: "wallet" as const },
];

export function AccountMenu({ isSignedIn }: { isSignedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const { data: profile } = useSWR<Profile>(
    isSignedIn ? proxyPath("profile") : null,
    apiFetcher,
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (!isSignedIn) {
    return (
      <Link href="/login" className="top-bar-login">
        ورود / ثبت‌نام
      </Link>
    );
  }

  const fullName = [profile?.name, profile?.lastName].filter(Boolean).join(" ").trim();
  const initial = fullName ? Array.from(fullName)[0]! : "ف";
  const mobileLabel = profile?.mobile ? toPersianDigits(profile.mobile) : null;

  async function handleLogout() {
    setIsLoggingOut(true);
    setLogoutError(null);
    try {
      const response = await fetch("/api/auth/logout", { method: "POST", cache: "no-store" });
      if (!response.ok) throw new Error("خروج از حساب انجام نشد. دوباره تلاش کنید.");
      window.location.replace("/");
    } catch (caught) {
      setLogoutError(caught instanceof Error ? caught.message : "خروج از حساب انجام نشد.");
      setIsLoggingOut(false);
    }
  }

  return (
    <div className="account-menu-root" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className="top-bar-account"
        aria-label={fullName ? `حساب کاربری ${fullName}` : "حساب کاربری"}
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        title="حساب کاربری"
        onClick={() => setOpen((value) => !value)}
      >
        <span className="top-bar-avatar" aria-hidden="true">
          {initial}
        </span>
      </button>

      {open ? (
        <div id={menuId} className="account-popover">
          <div className="account-popover-head">
            <span className="account-popover-name">{fullName || "حساب من"}</span>
            {mobileLabel ? <span className="account-popover-meta">{mobileLabel}</span> : null}
          </div>
          <nav className="account-popover-links" aria-label="میان‌برهای حساب">
            {ACCOUNT_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="account-popover-link"
                onClick={() => setOpen(false)}
              >
                <Icon name={item.icon} size={17} />
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>
          {logoutError ? (
            <p className="account-popover-error" role="alert">
              {logoutError}
            </p>
          ) : null}
          <button
            type="button"
            className="account-popover-logout"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            <Icon name="logout" size={17} />
            <span>{isLoggingOut ? "در حال خروج…" : "خروج از حساب"}</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import useSWR from "swr";
import { Icon } from "./icons";
import { UserAvatar } from "@/components/ui/user-avatar";
import { apiFetcher, proxyPath } from "@/lib/fetcher";
import type { Profile } from "@/lib/profile";
import { scrollToTop } from "@/lib/scroll";
import { useIsMobile } from "@/lib/use-media-query";

type BottomNavProps = {
  isSignedIn: boolean;
  onOpenFixsho: () => void;
  isFixshoOpen?: boolean;
};

const HIDDEN_PREFIXES = ["/admin", "/panel", "/login", "/register"];

export function BottomNav({ isSignedIn, onOpenFixsho, isFixshoOpen = false }: BottomNavProps) {
  const pathname = usePathname();
  const isMobile = useIsMobile();
  const { data: profile } = useSWR<Profile>(
    isSignedIn ? proxyPath("profile") : null,
    apiFetcher,
    { revalidateOnFocus: false, shouldRetryOnError: false },
  );
  const displayName = `${profile?.name ?? ""} ${profile?.lastName ?? ""}`.trim();
  const [mounted, setMounted] = useState(false);
  const [dockHidden, setDockHidden] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const hiddenRoute = HIDDEN_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  const visible = mounted && isMobile && !hiddenRoute;

  useEffect(() => {
    if (!visible) return;
    const nav = navRef.current;
    if (!nav) return;
    const update = () => {
      const rect = nav.getBoundingClientRect();
      const height = Math.ceil(rect.height + Math.max(0, window.innerHeight - rect.bottom));
      document.documentElement.style.setProperty("--bottom-nav-height", `${height}px`);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(nav);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [visible]);

  useEffect(() => {
    if (hiddenRoute) {
      document.documentElement.style.removeProperty("--bottom-nav-height");
    }
  }, [hiddenRoute]);

  useEffect(() => {
    setDockHidden(false);
  }, [pathname]);

  useEffect(() => {
    if (!visible) {
      setDockHidden(false);
      return;
    }
    let lastY = Math.max(0, window.scrollY);
    let ticking = false;
    const isScrollLocked = () =>
      document.body.classList.contains("fx-sheet-open") ||
      Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'));

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        const rawY = window.scrollY;
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        if (rawY < 0 || rawY > maxScroll + 1) {
          lastY = Math.max(0, Math.min(rawY, maxScroll));
          return;
        }
        if (isScrollLocked()) {
          lastY = rawY;
          return;
        }
        if (rawY < 48) {
          setDockHidden(false);
          lastY = rawY;
          return;
        }
        const delta = rawY - lastY;
        if (delta > 8) {
          setDockHidden(true);
          lastY = rawY;
        } else if (delta < -8) {
          setDockHidden(false);
          lastY = rawY;
        }
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [visible]);

  const handleHomeClick = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      if (pathname === "/") {
        event.preventDefault();
        scrollToTop();
      }
    },
    [pathname],
  );

  if (!visible) return null;

  const homeActive = pathname === "/";
  const matchesActive = pathname === "/matches" || pathname.startsWith("/matches/");
  const profileActive = pathname === "/profile" || pathname.startsWith("/profile/");
  const profileHref = isSignedIn ? "/profile" : "/login?next=%2Fprofile";

  return createPortal(
    <nav
      ref={navRef}
      className={`fxh-portal fxh-dock${dockHidden ? " is-hidden" : ""}`}
      dir="rtl"
      aria-label="ناوبری اصلی"
      onFocusCapture={() => setDockHidden(false)}
    >
      <span className="fxh-dock-surface" aria-hidden="true" />

      <Link
        href="/"
        className={`fxh-dock-item${homeActive ? " is-active" : ""}`}
        aria-current={homeActive ? "page" : undefined}
        aria-label="خانه"
        onClick={handleHomeClick}
      >
        <span className="fxh-dock-icon" aria-hidden="true">
          <Icon name={homeActive ? "homeFilled" : "home"} size={21} />
        </span>
        <span className="fxh-dock-label">خانه</span>
      </Link>

      <Link
        href="/matches"
        className={`fxh-dock-item${matchesActive ? " is-active" : ""}`}
        aria-current={matchesActive ? "page" : undefined}
        aria-label="مسابقات"
      >
        <span className="fxh-dock-icon" aria-hidden="true">
          <Icon name="trophy" size={21} />
        </span>
        <span className="fxh-dock-label">مسابقات</span>
      </Link>

      <Link href="/clubs" className="fxh-dock-item fxh-dock-cta-item" aria-label="رزرو زمین">
        <span className="fxh-dock-cta" aria-hidden="true">
          <Icon name="plus" size={22} />
        </span>
        <span className="fxh-dock-label fxh-dock-cta-label">رزرو زمین</span>
      </Link>

      <button
        type="button"
        className={`fxh-dock-item${isFixshoOpen ? " is-active" : ""}`}
        aria-haspopup="dialog"
        aria-expanded={isFixshoOpen}
        aria-label="فیکس‌شو"
        onClick={onOpenFixsho}
      >
        <span className="fxh-dock-icon" aria-hidden="true">
          <Icon name="bolt" size={21} />
        </span>
        <span className="fxh-dock-label">فیکس‌شو</span>
      </button>

      <Link
        href={profileHref}
        className={`fxh-dock-item${profileActive ? " is-active" : ""}`}
        aria-current={profileActive ? "page" : undefined}
        aria-label="پروفایل"
      >
        <span className="fxh-dock-icon" aria-hidden="true">
          {isSignedIn && profile?.avatarUrl ? (
            <UserAvatar src={profile.avatarUrl} name={displayName} size={24} alt="" />
          ) : (
            <Icon name="user" size={21} />
          )}
        </span>
        <span className="fxh-dock-label">پروفایل</span>
      </Link>
    </nav>,
    document.body,
  );
}

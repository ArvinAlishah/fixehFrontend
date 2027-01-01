"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "./icons";
import { NotificationBell } from "./notification-bell";
import { ThemeToggle } from "@/components/theme-toggle";
import { CartButton } from "./cart-button";
import { AccountMenu } from "./account-menu";
import { MoreMenu } from "./more-menu";
import { DESKTOP_NAV, isActive } from "./nav-config";

export function TopBar({ isSignedIn, currentRole }: { isSignedIn: boolean; currentRole?: string | null }) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 8);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setHidden(false);
  }, [pathname]);

  useEffect(() => {
    let lastY = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        ticking = false;
        const y = Math.max(0, window.scrollY);
        const delta = y - lastY;
        if (y < 96) {
          setHidden(false);
          lastY = y;
          return;
        }
        if (delta > 9) {
          const blocked =
            document.body.classList.contains("fx-sheet-open") ||
            Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'));
          if (!blocked) setHidden(true);
          lastY = y;
        } else if (delta < -9) {
          setHidden(false);
          lastY = y;
        }
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`top-bar${scrolled ? " is-scrolled" : ""}`}
      data-hidden={hidden ? "true" : "false"}
      onFocusCapture={() => setHidden(false)}
    >
      <div className="top-bar-inner">
        <Link href="/" className="top-bar-brand" aria-label="فیکسه — صفحه اصلی">
          <BrandMark />
          <span className="top-bar-wordmark" aria-hidden="true">
            <span className="top-bar-wordmark-name">فیکسه</span>
          </span>
        </Link>

        <nav className="top-bar-nav" aria-label="ناوبری اصلی">
          {DESKTOP_NAV.map((item) => {
            const active = isActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                className="top-bar-nav-link"
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
          <MoreMenu isSignedIn={isSignedIn} currentRole={currentRole} place="desktop" />
        </nav>

        <div className="top-bar-actions">
          <MoreMenu isSignedIn={isSignedIn} currentRole={currentRole} place="mobile" />
          <ThemeToggle />
          {isSignedIn ? <NotificationBell isSignedIn={isSignedIn} /> : null}
          <CartButton />
          <AccountMenu isSignedIn={isSignedIn} />
        </div>
      </div>
    </header>
  );
}

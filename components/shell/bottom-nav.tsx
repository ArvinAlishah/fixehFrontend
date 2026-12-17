"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MouseEvent } from "react";
import { Icon } from "./icons";
import { PRIMARY_NAV, isActive } from "./nav-config";
import { scrollToTop } from "@/lib/scroll";

export function BottomNav({ isSignedIn }: { isSignedIn: boolean }) {
  const pathname = usePathname();

  function handleHomeClick(event: MouseEvent<HTMLAnchorElement>) {
    if (pathname !== "/") return;
    event.preventDefault();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollToTop(reduced ? "auto" : "smooth");
  }

  return (
    <nav className="bottom-nav" aria-label="ناوبری اصلی">
      <ul className="bottom-nav-list">
        {PRIMARY_NAV.map((item) => {
          const active = isActive(pathname, item);
          const href =
            item.href === "/profile" && !isSignedIn
              ? `/login?next=${encodeURIComponent(item.href)}`
              : item.href;
          return (
            <li key={item.href} className={item.primary ? "bottom-nav-cell is-primary" : "bottom-nav-cell"}>
              <Link
                href={href}
                className="bottom-nav-item"
                onClick={item.href === "/" ? handleHomeClick : undefined}
                aria-current={active ? "page" : undefined}
                aria-label={item.label}
              >
                <span className="bottom-nav-icon">
                  <Icon name={item.icon} size={24} />
                </span>
                <span className="bottom-nav-label">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

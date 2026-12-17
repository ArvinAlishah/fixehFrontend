"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MouseEvent } from "react";
import { LightningIcon } from "@/components/home/icons";
import { scrollToTop } from "@/lib/scroll";
import { Icon } from "./icons";
import type { IconName } from "./nav-config";

type DockLink = {
  key: string;
  label: string;
  href: string;
  icon: IconName;
  also?: string[];
};

const DOCK_LINKS: DockLink[] = [
  { key: "home", label: "خانه", href: "/", icon: "home" },
  { key: "matches", label: "مسابقات", href: "/matches", icon: "trophy", also: ["/tournaments"] },
];

const DOCK_END_LINKS: DockLink[] = [
  { key: "coaches", label: "مربیان", href: "/coaches", icon: "users" },
  {
    key: "profile",
    label: "پروفایل",
    href: "/profile",
    icon: "user",
    also: ["/login", "/register"],
  },
];

function isLinkActive(pathname: string, item: DockLink): boolean {
  if (item.href === "/") return pathname === "/";
  const prefixes = [item.href, ...(item.also ?? [])];
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function BottomNav({
  isSignedIn,
  onOpenFixsho,
  isFixshoOpen = false,
}: {
  isSignedIn: boolean;
  onOpenFixsho: () => void;
  isFixshoOpen?: boolean;
}) {
  const pathname = usePathname();

  function handleHomeClick(event: MouseEvent<HTMLAnchorElement>) {
    if (pathname !== "/") return;
    event.preventDefault();
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollToTop(reduced ? "auto" : "smooth");
  }

  function renderLink(item: DockLink) {
    const active = isLinkActive(pathname, item);
    const href =
      item.href === "/profile" && !isSignedIn
        ? `/login?next=${encodeURIComponent(item.href)}`
        : item.href;
    return (
      <li key={item.key} className="bottom-nav-cell">
        <Link
          href={href}
          className="bottom-nav-item"
          onClick={item.href === "/" ? handleHomeClick : undefined}
          aria-current={active ? "page" : undefined}
          aria-label={item.label}
        >
          <span className="bottom-nav-icon">
            <Icon name={item.icon} size={21} />
          </span>
          <span className="bottom-nav-label">{item.label}</span>
        </Link>
      </li>
    );
  }

  return (
    <nav className="bottom-nav" aria-label="ناوبری اصلی">
      <ul className="bottom-nav-list">
        {DOCK_LINKS.map(renderLink)}
        <li className="bottom-nav-cell bottom-nav-cell-fixsho">
          <button
            type="button"
            className="bottom-nav-item bottom-nav-fixsho"
            onClick={onOpenFixsho}
            aria-haspopup="dialog"
            aria-expanded={isFixshoOpen}
            aria-label="فیکس‌شو"
          >
            <span className="bottom-nav-icon">
              <LightningIcon size={20} />
            </span>
            <span className="bottom-nav-label">فیکس‌شو</span>
          </button>
        </li>
        {DOCK_END_LINKS.map(renderLink)}
      </ul>
    </nav>
  );
}

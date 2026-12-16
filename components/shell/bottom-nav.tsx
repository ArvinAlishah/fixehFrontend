"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";
import { BOTTOM_NAV_GUEST, BOTTOM_NAV_SIGNED_IN, isActive } from "./nav-config";

export function BottomNav({ isSignedIn }: { isSignedIn: boolean }) {
  const pathname = usePathname();
  const items = isSignedIn ? BOTTOM_NAV_SIGNED_IN : BOTTOM_NAV_GUEST;

  return (
    <nav className="app-bottom-nav" aria-label="ناوبری پایین موبایل">
      <div className="app-bottom-nav-grid">
        {items.map((item) => (
          <Link key={item.href} href={item.href} aria-current={isActive(pathname, item) ? "page" : undefined}>
            <Icon name={item.icon} size={22} />
            <span>{item.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

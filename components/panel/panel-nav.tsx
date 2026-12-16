"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const PANEL_LINKS = [
  { href: "/panel", label: "داشبورد" },
  { href: "/panel/club", label: "اطلاعات باشگاه" },
  { href: "/panel/courts", label: "زمین‌ها" },
  { href: "/panel/bookings", label: "رزروها" },
  { href: "/panel/extras", label: "خدمات جانبی" },
  { href: "/panel/store", label: "فروشگاه" },
  { href: "/panel/tournaments", label: "تورنمنت‌ها" },
  { href: "/panel/settings", label: "حساب اجاره‌دهنده" },
];

export function PanelNav() {
  const pathname = usePathname();

  return (
    <nav className="panel-nav" aria-label="منوی پنل باشگاه">
      {PANEL_LINKS.map((link) => {
        const isActive = link.href === "/panel" ? pathname === "/panel" : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className="panel-nav-link"
            aria-current={isActive ? "page" : undefined}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

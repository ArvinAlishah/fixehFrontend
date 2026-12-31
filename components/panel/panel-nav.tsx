"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/shell/icons";

const NAV_GROUPS = [
  {
    label: "عملیات روزانه",
    links: [
      { href: "/panel", label: "نمای کلی", icon: "grid" as const },
      { href: "/panel/schedule", label: "برنامه زمانی و سانس‌ها", icon: "calendar" as const },
      { href: "/panel/bookings", label: "مدیریت رزروها", icon: "clock" as const },
    ],
  },
  {
    label: "مدیریت باشگاه",
    links: [
      { href: "/panel/club", label: "اطلاعات باشگاه", icon: "home" as const },
      { href: "/panel/courts", label: "زمین‌ها", icon: "court" as const },
      { href: "/panel/extras", label: "خدمات جانبی", icon: "plus" as const },
    ],
  },
  {
    label: "فروش و رویدادها",
    links: [
      { href: "/panel/store", label: "فروشگاه", icon: "store" as const },
      { href: "/panel/orders", label: "سفارش‌ها", icon: "bag" as const },
      { href: "/panel/tournaments", label: "تورنمنت‌ها", icon: "trophy" as const },
    ],
  },
  {
    label: "حساب کاربری",
    links: [{ href: "/panel/settings", label: "تنظیمات حساب", icon: "user" as const }],
  },
];

export function PanelNav() {
  const pathname = usePathname();

  return (
    <nav className="panel-nav" aria-label="منوی پنل باشگاه">
      {NAV_GROUPS.map((group) => (
        <section className="panel-nav-group" key={group.label}>
          <h2>{group.label}</h2>
          {group.links.map((link) => {
            const isActive = link.href === "/panel" ? pathname === "/panel" : pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link key={link.href} href={link.href} className="panel-nav-link" aria-current={isActive ? "page" : undefined}>
                <Icon name={link.icon} size={18} />
                <span>{link.label}</span>
              </Link>
            );
          })}
        </section>
      ))}
    </nav>
  );
}

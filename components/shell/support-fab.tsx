"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";

export function SupportFab() {
  const pathname = usePathname();
  const active = pathname === "/support" || pathname.startsWith("/support/");

  return (
    <Link
      href="/support"
      className="support-fab"
      aria-label="پشتیبانی و بازخورد"
      aria-current={active ? "page" : undefined}
    >
      <Icon name="headset" size={26} />
    </Link>
  );
}

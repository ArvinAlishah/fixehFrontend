"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "./icons";
import { metaFor } from "./nav-config";
import { ThemeToggle } from "@/components/theme-toggle";

// نوار بالایی زمینه‌ای: فقط برند، عنوان صفحه و کلید تم؛ هیچ پیوند ناوبری یا منوی همبرگری ندارد.
export function TopBar() {
  const pathname = usePathname();
  const meta = metaFor(pathname);

  return (
    <header className="top-bar">
      <div className="top-bar-inner">
        <Link href="/" className="top-bar-brand">
          <BrandMark />
          <span className="top-bar-brand-name">فیکسه</span>
        </Link>
        <div className="top-bar-titles">
          <span className="top-bar-title">{meta.title}</span>
          <span className="top-bar-subtitle">{meta.subtitle}</span>
        </div>
        <div className="top-bar-actions">
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}

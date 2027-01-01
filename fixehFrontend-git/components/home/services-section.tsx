import Link from "next/link";
import { Icon } from "@/components/shell/icons";
import type { IconName } from "@/components/shell/nav-config";

const SERVICES: { href: string; label: string; icon: IconName }[] = [
  { href: "/clubs", label: "رزرو زمین", icon: "grid" },
  { href: "/matches/new", label: "ساخت بازی", icon: "users" },
  { href: "/coaches", label: "کلاس و مربی", icon: "user" },
  { href: "/tournaments", label: "تورنمنت", icon: "trophy" },
];

export function ServicesSection() {
  return (
    <nav className="rf-services" aria-label="خدمات فیکسه">
      {SERVICES.map((service) => (
        <Link key={service.href} href={service.href} className="rf-service">
          <span aria-hidden="true"><Icon name={service.icon} size={22} /></span>
          {service.label}
        </Link>
      ))}
    </nav>
  );
}

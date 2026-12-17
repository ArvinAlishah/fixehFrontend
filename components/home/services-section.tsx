import Link from "next/link";
import { Icon } from "@/components/shell/icons";
import type { IconName } from "@/components/shell/nav-config";

const SERVICES: { href: string; label: string; description: string; icon: IconName }[] = [
  { href: "/coaches", label: "مربیان", description: "پیدا کردن مربی و کلاس", icon: "users" },
  { href: "/marketplace", label: "بازارچه", description: "خرید و فروش تجهیزات", icon: "store" },
  { href: "/tournaments", label: "تورنمنت‌ها", description: "مسابقات و جدول بازی‌ها", icon: "trophy" },
  { href: "/support", label: "پشتیبانی", description: "پاسخ سریع و بازخورد", icon: "headset" },
];

export function ServicesSection() {
  return (
    <section className="fx-services" aria-labelledby="fx-services-title">
      <h2 id="fx-services-title" className="fx-section-title">
        خدمات فیکسه
      </h2>
      <div className="fx-services-grid">
        {SERVICES.map((service) => (
          <Link key={service.href} href={service.href} className="fx-service-card">
            <span className="fx-service-icon" aria-hidden="true">
              <Icon name={service.icon} size={22} />
            </span>
            <span className="fx-service-text">
              <span className="fx-service-label">{service.label}</span>
              <span className="fx-service-desc">{service.description}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

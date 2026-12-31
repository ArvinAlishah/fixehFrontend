import Link from "next/link";
import { Icon } from "./icons";
import type { NavItem } from "./nav-config";

// دسترسی به بخش‌های ثانویه از راه پروفایل و صفحه‌ی اصلی (چون نوار پایین فقط پنج مقصد اصلی دارد).
export function ServicesHub({
  items,
  heading,
  id,
  account,
}: {
  items: NavItem[];
  heading: string;
  id: string;
  account?: React.ReactNode;
}) {
  return (
    <section className="services-hub" aria-labelledby={id}>
      <h2 id={id} className="h4">{heading}</h2>
      <ul className="services-grid">
        {items.map((item) => (
          <li key={item.href}>
            <Link href={item.href} className="services-link">
              <Icon name={item.icon} size={20} />
              <span>{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
      {account ? <div className="services-account">{account}</div> : null}
    </section>
  );
}

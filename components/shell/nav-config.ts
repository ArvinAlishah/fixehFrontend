import { ADMIN_ROLES } from "@/lib/admin";
import { OWNER_ROLE } from "@/lib/owner";

export type IconName =
  | "home" | "homeFilled" | "grid" | "plus" | "court" | "calendar" | "wallet" | "users" | "store" | "activity"
  | "shield" | "user" | "login" | "logout" | "menu" | "close" | "sun" | "moon"
  | "bell" | "trophy" | "bag" | "help" | "headset" | "globe" | "check" | "clock" | "send" | "whistle" | "cart" | "bolt"
  | "heart" | "star" | "message";

export type NavItem = {
  href: string;
  label: string;
  icon: IconName;
  // مسیرهای دیگری که همین آیتم ناوبری را فعال نشان می‌دهند
  also?: string[];
  // آیتم برجسته‌ی نوار پایین (رزرو زمین)
  primary?: boolean;
};

// ناوبری اصلی: پنج آیتم نوار شناور پایین برای همه‌ی اندازه‌های صفحه (اعلان‌ها با زنگ نوار بالا در دسترس است)
export const PRIMARY_NAV: NavItem[] = [
  { href: "/", label: "خانه", icon: "home" },
  { href: "/clubs", label: "رزرو زمین", icon: "court", also: ["/courts"], primary: true },
  { href: "/matches", label: "مسابقات", icon: "trophy" },
  { href: "/coaches", label: "مربیان", icon: "users" },
  { href: "/profile", label: "پروفایل", icon: "user", also: ["/login", "/register"] },
];

// خدمات ثانویه که از پروفایل (و بخش خدمات صفحه‌ی اصلی برای مهمان‌ها) در دسترس‌اند
export const SERVICES_NAV: NavItem[] = [
  { href: "/dashboard", label: "داشبورد من", icon: "grid" },
  { href: "/bookings", label: "رزروهای من", icon: "calendar" },
  { href: "/wallet", label: "کیف پول", icon: "wallet" },
  { href: "/friends", label: "دوستان", icon: "users" },
  { href: "/orders", label: "سفارش‌ها", icon: "bag" },
  { href: "/coaches", label: "مربیان", icon: "activity" },
  { href: "/marketplace", label: "بازارچه", icon: "store" },
  { href: "/tournaments", label: "تورنمنت‌ها", icon: "trophy" },
  { href: "/support", label: "پشتیبانی و بازخورد", icon: "help" },
  { href: "/panel", label: "پنل باشگاه", icon: "shield" },
];

export const PUBLIC_SERVICES: NavItem[] = [
  { href: "/coaches", label: "مربیان", icon: "activity" },
  { href: "/marketplace", label: "بازارچه", icon: "store" },
  { href: "/tournaments", label: "تورنمنت‌ها", icon: "trophy" },
  { href: "/support", label: "پشتیبانی", icon: "help" },
];

// پیوندهای اصلی هدر دسکتاپ: فقط مسیرهای واقعی کشف و رزرو (بدون خانه و بازارچه)
export const DESKTOP_NAV: NavItem[] = [
  { href: "/clubs", label: "رزرو زمین", icon: "court", also: ["/courts"], primary: true },
  { href: "/tournaments", label: "تورنمنت‌ها", icon: "trophy" },
  { href: "/matches", label: "مسابقات", icon: "trophy" },
  { href: "/coaches", label: "مربیان", icon: "users" },
];

export type MoreMenuSection = {
  id: string;
  title: string;
  items: NavItem[];
};

function pickNavItems(sources: NavItem[], hrefs: string[]): NavItem[] {
  const seen = new Set<string>();
  const result: NavItem[] = [];
  for (const href of hrefs) {
    if (seen.has(href)) continue;
    const found = sources.find((item) => item.href === href);
    if (!found) continue;
    seen.add(href);
    result.push(found);
  }
  return result;
}

// پیوند پنل بر اساس نقش فعال: مدیر/مدیر ارشد به پنل مدیریت، باشگاه‌دار به پنل باشگاه.
export function rolePanelItem(role?: string | null): NavItem {
  if (role && ADMIN_ROLES.includes(role)) {
    return { href: "/admin", label: "پنل مدیریت", icon: "shield" };
  }
  if (role === OWNER_ROLE) {
    return { href: "/panel", label: "پنل باشگاه", icon: "shield" };
  }
  return { href: "/panel", label: "پنل باشگاه", icon: "shield" };
}

// همه‌ی آیتم‌های منوی «بیشتر» از ناوبری موجود مشتق می‌شوند تا برچسب/مسیر تکراری ساخته نشود
export function getMoreMenuSections(isSignedIn: boolean, currentRole?: string | null): MoreMenuSection[] {
  const allSources = [...PRIMARY_NAV, ...SERVICES_NAV, ...PUBLIC_SERVICES];
  const services = [...pickNavItems(allSources, ["/marketplace"]), rolePanelItem(currentRole)];
  const sections: MoreMenuSection[] = [{ id: "services", title: "کشف و خدمات", items: services }];

  if (isSignedIn) {
    sections.push({
      id: "mine",
      title: "خدمات من",
      items: pickNavItems(SERVICES_NAV, ["/dashboard", "/bookings", "/wallet", "/friends", "/orders"]),
    });
  }

  const supportItems = pickNavItems(SERVICES_NAV, ["/support"]);
  sections.push({
    id: "support",
    title: "پشتیبانی",
    items: isSignedIn
      ? [{ href: "/notifications", label: "اعلان‌ها", icon: "bell" }, ...supportItems]
      : supportItems,
  });

  return sections;
}

export function isActive(pathname: string, item: NavItem): boolean {
  if (item.href === "/") return pathname === "/";
  const prefixes = [item.href, ...(item.also ?? [])];
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export const ROUTE_META: Array<{ prefix?: string; exactly?: boolean; meta: { title: string; subtitle: string } }> = [
  { exactly: true, prefix: "/", meta: { title: "خانه", subtitle: "زمین مناسب را پیدا کن، هم‌بازی پیدا کن، رزرو کن." } },
  { prefix: "/clubs", meta: { title: "باشگاه‌ها", subtitle: "باشگاه‌های تأییدشده‌ی پدل را ببین و مقایسه کن." } },
  { prefix: "/courts", meta: { title: "زمین‌ها", subtitle: "ساعت‌های خالی و امکانات هر زمین." } },
  { prefix: "/bookings", meta: { title: "رزروهای من", subtitle: "وضعیت رزروها، پرداخت و لغو." } },
  { prefix: "/matches", meta: { title: "مسابقات", subtitle: "بازی‌های باز و بازی‌های خودت را مدیریت کن." } },
  { prefix: "/tournaments", meta: { title: "تورنمنت‌ها", subtitle: "مسابقات پدل و ثبت‌نام در تورنمنت‌ها." } },
  { prefix: "/notifications", meta: { title: "اعلان‌ها", subtitle: "یادآوری‌ها، دعوت‌ها و پاسخ بازخوردها." } },
  { prefix: "/profile", meta: { title: "پروفایل من", subtitle: "اطلاعات، عکس و ترجیحات بازی." } },
  { prefix: "/dashboard", meta: { title: "داشبورد من", subtitle: "خلاصه‌ی زنده‌ی وضعیت تو." } },
  { prefix: "/wallet", meta: { title: "کیف پول", subtitle: "موجودی، واریز و تراکنش‌ها." } },
  { prefix: "/orders", meta: { title: "سفارش‌ها", subtitle: "سفارش‌های بازارچه." } },
  { prefix: "/friends", meta: { title: "دوستان", subtitle: "دوستان و هم‌بازی‌هایت." } },
  { prefix: "/coaches", meta: { title: "مربیان", subtitle: "مربیان پدل و رزرو جلسه‌ی تمرین." } },
  { prefix: "/marketplace", meta: { title: "بازارچه", subtitle: "خرید و فروش دست‌دوم‌های پدل." } },
  { prefix: "/support", meta: { title: "پشتیبانی", subtitle: "بازخورد و پیگیری درخواست‌ها." } },
  { prefix: "/panel", meta: { title: "پنل باشگاه", subtitle: "مدیریت باشگاه." } },
];

export function metaFor(pathname: string): { title: string; subtitle: string } {
  for (const route of ROUTE_META) {
    if (route.exactly) {
      if (route.prefix === pathname) return route.meta;
      continue;
    }
    if (route.prefix && (pathname === route.prefix || pathname.startsWith(`${route.prefix}/`))) return route.meta;
  }
  return { title: "فیکسه", subtitle: "رزرو زمین پدل" };
}

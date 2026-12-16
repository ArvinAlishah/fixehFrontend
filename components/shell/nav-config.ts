export type IconName =
  | "home" | "grid" | "plus" | "calendar" | "wallet" | "users" | "store" | "activity"
  | "shield" | "user" | "login" | "logout" | "menu" | "close" | "sun" | "moon"
  | "bell" | "trophy" | "bag" | "help" | "globe" | "check" | "clock" | "send";

export type NavItem = {
  href: string;
  label: string;
  icon: IconName;
  badge?: string;
  /** مسیرهای دیگری که این آیتم را فعال نشان می‌دهند (مثلاً صفحه زمین زیرمجموعه‌ی رزرو زمین است) */
  also?: string[];
  auth?: boolean;
};

export const MAIN_NAV: NavItem[] = [
  { href: "/", label: "صفحه اصلی فیکسه", icon: "home" },
  { href: "/dashboard", label: "پیشخوان کاربری", icon: "grid", auth: true },
  { href: "/clubs", label: "رزرو زمین", icon: "plus", badge: "آنلاین", also: ["/courts"] },
  { href: "/tournaments", label: "تورنمنت‌ها", icon: "trophy" },
  { href: "/matches", label: "بازی‌های باز", icon: "users" },
  { href: "/coaches", label: "مربیان", icon: "activity" },
  { href: "/marketplace", label: "بازار پدل", icon: "store", also: ["/marketplace/new", "/marketplace/mine"] },
  { href: "/friends", label: "دوستان من", icon: "users", auth: true },
  { href: "/bookings", label: "رزروهای من", icon: "calendar", auth: true },
  { href: "/orders", label: "سفارش‌های فروشگاه", icon: "bag", auth: true },
  { href: "/wallet", label: "کیف پول و تراکنش‌ها", icon: "wallet", auth: true },
  { href: "/notifications", label: "اعلان‌ها", icon: "bell", auth: true },
  { href: "/profile", label: "پروفایل و عکس من", icon: "user", auth: true },
  { href: "/support", label: "پشتیبانی و بازخورد", icon: "help" },
];

export const MANAGE_NAV: NavItem[] = [{ href: "/panel", label: "پنل باشگاه", icon: "activity" }];

export const BOTTOM_NAV_SIGNED_IN: NavItem[] = [
  { href: "/", label: "خانه", icon: "home" },
  { href: "/dashboard", label: "پیشخوان", icon: "grid" },
  { href: "/clubs", label: "رزرو زمین", icon: "plus", also: ["/courts"] },
  { href: "/bookings", label: "رزروها", icon: "calendar" },
  { href: "/wallet", label: "کیف پول", icon: "wallet" },
];

export const BOTTOM_NAV_GUEST: NavItem[] = [
  { href: "/", label: "خانه", icon: "home" },
  { href: "/clubs", label: "رزرو زمین", icon: "plus", also: ["/courts"] },
  { href: "/matches", label: "بازی‌ها", icon: "users" },
  { href: "/tournaments", label: "تورنمنت", icon: "trophy" },
  { href: "/login", label: "ورود", icon: "login" },
];

export function isActive(pathname: string, item: Pick<NavItem, "href" | "also">): boolean {
  const hit = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  return hit(item.href) || (item.also ?? []).some(hit);
}

type Meta = { title: string; subtitle: string };

// عنوان و توضیح هدر برای هر بخش؛ اولین تطابق (بلندترین پیشوند) برنده است.
const ROUTE_META: { prefix: string; meta: Meta }[] = [
  { prefix: "/panel/tournaments", meta: { title: "تورنمنت‌های باشگاه", subtitle: "ساخت تورنمنت، مدیریت ثبت‌نام تیم‌ها و ثبت نتایج." } },
  { prefix: "/panel/extras", meta: { title: "خدمات جانبی", subtitle: "خدمات و تجهیزات قابل افزودن به رزرو." } },
  { prefix: "/panel/store", meta: { title: "فروشگاه باشگاه", subtitle: "محصولات، موجودی و سفارش‌های فروشگاه باشگاه." } },
  { prefix: "/panel/bookings", meta: { title: "رزروهای باشگاه", subtitle: "رزروهای زمین‌ها را بر اساس بازه زمانی و وضعیت فیلتر کنید." } },
  { prefix: "/panel/courts", meta: { title: "زمین‌ها", subtitle: "زمین‌های باشگاه، قیمت، امکانات و عکس‌ها را مدیریت کنید." } },
  { prefix: "/panel/club", meta: { title: "اطلاعات باشگاه", subtitle: "مشخصات، عکس‌ها و امکانات باشگاه را مدیریت کنید." } },
  { prefix: "/panel/settings", meta: { title: "حساب اجاره‌دهنده", subtitle: "اطلاعات کسب‌وکار و راه ارتباطی خود را به‌روز کنید." } },
  { prefix: "/panel", meta: { title: "داشبورد باشگاه", subtitle: "خلاصه رزروها، درآمد و وضعیت باشگاه شما." } },
  { prefix: "/admin", meta: { title: "کنسول مدیریت", subtitle: "بررسی باشگاه‌ها، آگهی‌ها و درخواست‌های اجاره‌دهندگان." } },
  { prefix: "/tournaments", meta: { title: "تورنمنت‌های پدل", subtitle: "تورنمنت‌های جاری و پیش‌رو؛ با هم‌تیمی‌ات ثبت‌نام کن." } },
  { prefix: "/dashboard", meta: { title: "پیشخوان کاربری", subtitle: "مدیریت هوشمند زمین‌ها و رزروها در فیکسه" } },
  { prefix: "/clubs", meta: { title: "باشگاه‌های پدل", subtitle: "باشگاه مورد نظرتان را جستجو کنید و زمین خالی را رزرو کنید." } },
  { prefix: "/courts", meta: { title: "رزرو آنلاین زمین پدل", subtitle: "انتخاب روز، ساعت سانس و پرداخت آنلاین" } },
  { prefix: "/bookings", meta: { title: "رزروهای من", subtitle: "وضعیت رزروها، پرداخت و لغو را از همین صفحه مدیریت کنید." } },
  { prefix: "/orders", meta: { title: "سفارش‌های فروشگاه", subtitle: "سفارش‌های تجهیزات باشگاه و وضعیت پرداخت و تحویل آن‌ها." } },
  { prefix: "/coaches", meta: { title: "مربیان پدل", subtitle: "مربی پیدا کنید و ساعت تمرین رزرو کنید" } },
  { prefix: "/friends", meta: { title: "دوستان من", subtitle: "دوستان و درخواست‌های دوستی" } },
  { prefix: "/profile", meta: { title: "پروفایل من", subtitle: "اطلاعات، عکس، ترجیحات بازی و آمار برد و باخت" } },
  { prefix: "/wallet", meta: { title: "کیف پول و تراکنش‌ها", subtitle: "مدیریت اعتبار، شارژ و برداشت" } },
  { prefix: "/notifications", meta: { title: "اعلان‌ها", subtitle: "رویدادهای رزرو، بازی و پرداخت شما" } },
  { prefix: "/support", meta: { title: "پشتیبانی و بازخورد", subtitle: "موضوع خود را بفرستید و پاسخ تیم فیکسه را ببینید." } },
  { prefix: "/matches/join", meta: { title: "پیوستن به بازی", subtitle: "با لینک دعوت به بازی بپیوندید." } },
  { prefix: "/matches", meta: { title: "بازی‌های باز", subtitle: "به یک بازی بپیوندید و هم‌بازی پیدا کنید" } },
  { prefix: "/marketplace/mine", meta: { title: "آگهی‌های من", subtitle: "آگهی‌های ارسالی شما و وضعیت بررسی آن‌ها." } },
  { prefix: "/marketplace/new", meta: { title: "ثبت آگهی جدید", subtitle: "زمین، باشگاه یا سهم خود را برای فروش ثبت کنید." } },
  { prefix: "/marketplace", meta: { title: "بازار پدل", subtitle: "آگهی‌های خرید و فروش تجهیزات و مربی" } },
  { prefix: "/payment", meta: { title: "نتیجه پرداخت", subtitle: "وضعیت پرداخت شما در فیکسه" } },
];

export function metaFor(pathname: string): Meta {
  if (pathname === "/") return { title: "فیکسه — پلتفرم رزرو آنلاین پدل", subtitle: "زمین پدل را آنلاین فیکس کن و دنگ را هوشمند تقسیم کن" };
  const hit = ROUTE_META.find((r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`));
  return hit ? hit.meta : { title: "فیکسه", subtitle: "رزرو آنلاین زمین‌های پدل" };
}

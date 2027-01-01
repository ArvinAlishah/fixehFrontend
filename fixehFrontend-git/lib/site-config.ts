export type SocialLinkId = "instagram" | "telegram" | "linkedin" | "aparat";

export type SocialLink = {
  id: SocialLinkId;
  label: string;
  href: string;
  enabled: boolean;
};

export const SITE_CONFIG = {
  name: "فیکسه",
  tagline: "رزرو آنلاین زمین‌ها و مجموعه‌های ورزشی",
  description: "پلتفرم آنلاین رزرو زمین، پیداکردن هم‌بازی و مربی در چند کلیک.",
  footerTagline: "رزرو آنلاین زمین‌های ورزشی",
  defaultJalaliYear: "۱۴۰۵",
} as const;

// فقط لینک‌هایی که آدرس واقعی دارند نمایش داده می‌شوند؛ href خالی همراه enabled: false است.
export const SOCIAL_LINKS: SocialLink[] = [
  // TODO: آدرس رسمی اینستاگرام فیکسه را اینجا قرار دهید و enabled را true کنید.
  { id: "instagram", label: "اینستاگرام", href: "", enabled: false },
  // TODO: آدرس رسمی تلگرام فیکسه را اینجا قرار دهید و enabled را true کنید.
  { id: "telegram", label: "تلگرام", href: "", enabled: false },
  // TODO: آدرس رسمی لینکدین فیکسه را اینجا قرار دهید و enabled را true کنید.
  { id: "linkedin", label: "لینکدین", href: "", enabled: false },
  // TODO: آدرس رسمی آپارات فیکسه را اینجا قرار دهید و enabled را true کنید.
  { id: "aparat", label: "آپارات", href: "", enabled: false },
];

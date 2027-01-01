import { SITE_CONFIG } from "./site-config";

export type FooterRecord = {
  id?: number | string;
  title?: string | null;
  label?: string | null;
  description?: string | null;
  icon?: string | null;
  iconUrl?: string | null;
  url?: string | null;
  href?: string | null;
  platform?: string | null;
  displayOrder?: number | null;
  isActive?: boolean | null;
  enabled?: boolean | null;
  openInNewTab?: boolean | null;
  links?: FooterRecord[] | null;
  [key: string]: unknown;
};

export type FooterSettings = Record<string, unknown>;

export type FooterData = {
  settings?: FooterSettings | null;
  pillars?: FooterRecord[] | null;
  columns?: FooterRecord[] | null;
  socialLinks?: FooterRecord[] | null;
  seoLinks?: FooterRecord[] | null;
  [key: string]: unknown;
};

export type FooterColumnView = {
  key: string;
  title: string;
  links: Array<{ key: string; label: string; href: string; external: boolean }>;
};

const LINK_LABEL_KEYS = ["title", "label", "text", "name"];
const LINK_URL_KEYS = ["url", "href", "link", "path"];

function isMediaUrl(value: string): boolean {
  return value.startsWith("/") || /^https?:\/\//i.test(value) || value.startsWith("data:image/");
}

function firstMediaUrl(record: Record<string, unknown>, keys: string[]): string {
  const value = firstString(record, keys);
  return isMediaUrl(value) ? value : "";
}

function firstString(record: Record<string, unknown>, keys: string[]): string {
  const entries = Object.entries(record);
  for (const candidate of keys) {
    const found = entries.find(([key]) => key.toLowerCase() === candidate.toLowerCase());
    if (found && typeof found[1] === "string" && found[1].trim()) return found[1].trim();
  }
  return "";
}

export function isFooterItemVisible(item: FooterRecord | null | undefined): boolean {
  if (!item) return false;
  if (item.isActive === false || item.enabled === false) return false;
  return true;
}

export function sortFooterItems(items: FooterRecord[] | null | undefined): FooterRecord[] {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item): item is FooterRecord => Boolean(item) && typeof item === "object")
    .filter(isFooterItemVisible)
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const aOrder = typeof a.item.displayOrder === "number" ? a.item.displayOrder : Number.MAX_SAFE_INTEGER;
      const bOrder = typeof b.item.displayOrder === "number" ? b.item.displayOrder : Number.MAX_SAFE_INTEGER;
      return aOrder - bOrder || a.index - b.index;
    })
    .map(({ item }) => item);
}

export function footerItemLabel(item: FooterRecord, fallback = ""): string {
  return firstString(item, LINK_LABEL_KEYS) || fallback;
}

export function footerItemHref(item: FooterRecord): string {
  const raw = firstString(item, LINK_URL_KEYS);
  return safeFooterHref(raw);
}

export function safeFooterHref(raw: string): string {
  const value = raw.trim();
  if (!value) return "#";
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  if (value.startsWith("#")) return value;
  if (/^https?:\/\//i.test(value)) return value;
  if (/^(mailto|tel):/i.test(value)) return value;
  return "#";
}

export function footerSetting(settings: FooterSettings | null | undefined, keys: string[]): string {
  if (!settings || typeof settings !== "object") return "";
  return firstString(settings, keys);
}

export function footerContact(settings: FooterSettings | null | undefined) {
  return {
    phone: footerSetting(settings, ["contactPhone", "phone", "phoneNumber", "supportPhone", "mobile"]),
    email: footerSetting(settings, ["contactEmail", "email", "supportEmail"]),
    address: footerSetting(settings, ["contactAddress", "address", "supportAddress"]),
  };
}

export function footerDescription(settings: FooterSettings | null | undefined): string {
  return footerSetting(settings, ["description", "footerDescription", "tagline", "about"]);
}

export function footerCopyright(settings: FooterSettings | null | undefined): string {
  return footerSetting(settings, ["copyright", "copyrightText", "copyRightText", "copyRight"]);
}

export function footerColumns(data: FooterData): FooterColumnView[] {
  return sortFooterItems(data.columns)
    .map((column, columnIndex) => {
      const links = sortFooterItems(Array.isArray(column.links) ? column.links : [])
        .map((link, linkIndex) => {
          const label = footerItemLabel(link);
          const href = footerItemHref(link);
          if (!label || href === "#") return null;
          return {
            key: String(link.id ?? `${columnIndex}-${linkIndex}`),
            label,
            href,
            external: /^https?:\/\//i.test(href),
          };
        })
        .filter((link): link is NonNullable<typeof link> => link !== null);
      return {
        key: String(column.id ?? columnIndex),
        title: footerItemLabel(column, "پیوندها"),
        links,
      };
    })
    .filter((column) => column.links.length > 0);
}

export function footerSocials(data: FooterData) {
  return sortFooterItems(data.socialLinks)
    .map((social, index) => {
      const href = footerItemHref(social);
      const label = footerItemLabel(social, firstString(social, ["platform"]) || "شبکه اجتماعی");
      if (href === "#") return null;
      return {
        key: String(social.id ?? index),
        label,
        href,
        iconUrl: firstMediaUrl(social, ["iconUrl", "icon", "imageUrl", "logoUrl"]),
        openInNewTab: social.openInNewTab !== false,
      };
    })
    .filter((social): social is NonNullable<typeof social> => social !== null);
}

export function footerSeoLinks(data: FooterData) {
  return sortFooterItems(data.seoLinks)
    .map((link, index) => {
      const label = footerItemLabel(link);
      const href = footerItemHref(link);
      if (!label || href === "#") return null;
      return { key: String(link.id ?? index), label, href, external: /^https?:\/\//i.test(href) };
    })
    .filter((link): link is NonNullable<typeof link> => link !== null);
}

export const FALLBACK_FOOTER: FooterData = {
  settings: {
    description: SITE_CONFIG.description,
  },
  pillars: [],
  columns: [
    {
      id: "discover",
      title: "کشف و بازی",
      displayOrder: 1,
      links: [
        { id: "d1", title: "رزرو زمین", url: "/clubs", displayOrder: 1 },
        { id: "d2", title: "تورنمنت‌ها", url: "/tournaments", displayOrder: 2 },
        { id: "d3", title: "بازی‌های آزاد", url: "/matches", displayOrder: 3 },
        { id: "d4", title: "مربیان", url: "/coaches", displayOrder: 4 },
      ],
    },
    {
      id: "account",
      title: "حساب من",
      displayOrder: 2,
      links: [
        { id: "a1", title: "پروفایل", url: "/profile", displayOrder: 1 },
        { id: "a2", title: "سبد خرید", url: "/orders", displayOrder: 2 },
        { id: "a3", title: "رزروهای من", url: "/bookings", displayOrder: 3 },
        { id: "a4", title: "کیف پول", url: "/wallet", displayOrder: 4 },
      ],
    },
    {
      id: "help",
      title: "راهنما و پشتیبانی",
      displayOrder: 3,
      links: [
        { id: "h1", title: "پشتیبانی", url: "/support", displayOrder: 1 },
        { id: "h2", title: "بازارچه", url: "/marketplace", displayOrder: 2 },
        { id: "h3", title: "اعلان‌ها", url: "/notifications", displayOrder: 3 },
        { id: "h4", title: "ورود / ثبت‌نام", url: "/login", displayOrder: 4 },
      ],
    },
  ],
  socialLinks: [],
  seoLinks: [],
};

export function footerPillars(data: FooterData) {
  return sortFooterItems(data.pillars).map((pillar, index) => ({
    key: String(pillar.id ?? index),
    title: footerItemLabel(pillar, "ستون"),
    description: firstString(pillar, ["description", "text", "subtitle"]),
    iconUrl: firstMediaUrl(pillar, ["iconUrl", "icon", "imageUrl"]),
  }));
}

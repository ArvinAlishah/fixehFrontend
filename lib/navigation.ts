import { ADMIN_ROLES } from "./admin";
import { OWNER_ROLE } from "./owner";

export function roleHomePath(role?: string | null): string {
  if (role && ADMIN_ROLES.includes(role)) return "/admin";
  if (role === OWNER_ROLE) return "/panel";
  return "/";
}

// فقط مسیرهای داخلی را می‌پذیرفت تا پارامتر next برای هدایت به سایت دیگر سوءاستفاده نشود.
export function safeNextPath(value: string | null | undefined, fallback = "/"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return fallback;
  // نویسه‌های کنترلی (از جمله whitespace و \n) می‌توانند مسیر را برای مرورگر جابه‌جا کنند
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(value)) return fallback;
  // /login به‌عنوان مقصد یعنی حلقه‌ی ورود؛ مسیرهای زیر /login هم رد می‌شوند
  const pathOnly = value.split(/[?#]/)[0];
  if (pathOnly === "/login" || pathOnly.startsWith("/login/")) return fallback;
  return value;
}

// مقصد پس از ورود/انتخاب نقش: پنل هر نقش فقط به بخش خودش می‌رود و next ناسازگار نادیده گرفته می‌شود.
export function postAuthPath(nextPath: string | null | undefined, role?: string | null): string {
  const next = safeNextPath(nextPath);
  const home = roleHomePath(role);
  if (next === "/") return home;
  const pathOnly = next.split(/[?#]/)[0];
  if (pathOnly === "/admin" || pathOnly.startsWith("/admin/")) {
    return role && ADMIN_ROLES.includes(role) ? next : home;
  }
  if (pathOnly === "/panel" || pathOnly.startsWith("/panel/")) {
    return role === OWNER_ROLE ? next : home;
  }
  return next;
}

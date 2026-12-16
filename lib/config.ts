// آدرس پایه‌ی بک‌اند ASP.NET. با متغیر محیطی API_BASE_URL (فایل .env.development یا .env.production) عوض می‌شود.
// پیش‌فرض همان آدرس https در launchSettings.json بک‌اند است.
export const API_BASE_URL = process.env.API_BASE_URL ?? "https://localhost:7221";

// نام کوکی نشست؛ توکن JWT فقط در کوکی httpOnly نگه‌داری می‌شود و هرگز به مرورگر داده نمی‌شود.
export const AUTH_COOKIE_NAME = "padel_session";

export const APP_TIMEZONE = "Asia/Tehran";

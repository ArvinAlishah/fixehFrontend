export const APP_TIMEZONE = "Asia/Tehran";

// در کد کلاینت متغیر API_BASE_URL در دسترس نیست؛ آدرس پایه‌ی نمایش-media در مرورگر از این مقدار خوانده می‌شود.
// در Production اگر تنظیم نشده باشد، آدرس نسبی هم‌مبدأ می‌ماند و به localhost کاربر اشاره نمی‌کند.
const configuredMediaBase = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");
export const PUBLIC_MEDIA_BASE_URL =
  configuredMediaBase ?? (process.env.NODE_ENV === "development" ? "https://localhost:7221" : "");

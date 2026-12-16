// فقط مسیرهای داخلی را می‌پذیرد تا پارامتر next برای هدایت به سایت دیگر سوءاستفاده نشود.
export function safeNextPath(value: string | null | undefined, fallback = "/"): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return fallback;
  return value;
}

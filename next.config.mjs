const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // نشانگر توسعه روی گوشه‌ی پایین‌چپ می‌نشیند و در نمای موبایل جلوی دکمه‌ی «پروفایل» نوار پایین را می‌گیرد؛
  // خطاهای زمان کامپایل و اجرا همچنان نمایش داده می‌شوند.
  devIndicators: false,
  // در حالت توسعه، اگر صفحه از مبدأ دیگری (مثل 127.0.0.1 یا دامنه‌ی پیش‌نمایش) باز شود،
  // Next منابع dev را برای امنیت مسدود می‌کند و hydration از کار می‌افتد؛ این مبدأ‌ها مجاز می‌شوند.
  allowedDevOrigins: ["*.vercel.run", "*.p4.mlaiworld.com", "localhost", "127.0.0.1", "*.space-z.ai"],
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;

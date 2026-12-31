// درخواست‌های تغییردهنده‌ی cross-site (مثل فرم multipart ثبت‌نام یا POST با کوکی) باید رد شوند
// تا Login CSRF و درخواست‌های جعلی از سایت دیگر ممکن نباشد.
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const host = request.headers.get("host") ?? new URL(request.url).host;
      if (new URL(origin).host !== host) return false;
    } catch {
      return false;
    }
  }
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") return false;
  return true;
}

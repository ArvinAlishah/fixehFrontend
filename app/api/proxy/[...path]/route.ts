import { NextResponse } from "next/server";
import { forwardToApi } from "@/lib/api";
import { isSameOrigin } from "@/lib/same-origin";
import { clearSessionCookie, getSessionToken } from "@/lib/session";

// فهرست مجاز صریح برای auth/* از سمت مرورگر: فقط مسیرهای خواندنی.
// ورود، ثبت‌نام، تغییر نقش، تغییر رمز و خروج فقط از مسیرهای اختصاصی BFF انجام می‌شوند تا توکن هرگز به مرورگر نرسد.
const ALLOWED_AUTH_ROUTES = new Set(["auth/roles", "auth/me"]);

// مسیریابی بک‌اند (ASP.NET) به بزرگی و کوچکی حروف حساس نیست، پس مقایسه هم باید همین‌طور باشد؛
// سگمنت خالی یا «.»/«..» یا شامل جداکننده، تلاش برای عبور از محدودیت مسیر است و رد می‌شود.
function isBlockedRequest(method: string, segments: string[]): boolean {
  const lowerSegments = segments.map((segment) => segment.toLowerCase());
  if (
    lowerSegments.some(
      (segment) => segment === "" || segment === "." || segment === ".." || segment === "ai" || segment.includes("/") || segment.includes("\\"),
    )
  ) {
    return true;
  }
  if (lowerSegments[0] === "auth") {
    if (method !== "GET") return true;
    return !ALLOWED_AUTH_ROUTES.has(lowerSegments.join("/"));
  }
  return false;
}

type ProxyContext = { params: Promise<{ path: string[] }> };

async function proxyToApi(request: Request, context: ProxyContext) {
  const { path } = await context.params;

  // دروازه‌ی هوش مصنوعی (api/ai/*) فقط با کلید fxai_ کار می‌کند، نه با کوکی نشست کاربر؛
  // از مرورگر قابل فراخوانی نیست تا کلیدهای ادمین به دست کاربران نرسد.
  if (isBlockedRequest(request.method, path)) {
    return NextResponse.json({ title: "مسیر مورد نظر پیدا نشد", code: "NOT_FOUND" }, { status: 404 });
  }

  // درخواست‌های تغییردهنده‌ی cross-site (CSRF) رد می‌شوند؛ SameSite=Lax لایه‌ی اول است و این بررسی دفاع دوم.
  if (request.method !== "GET" && !isSameOrigin(request)) {
    return NextResponse.json({ title: "درخواست از منبع نامعتبر است.", code: "INVALID_ORIGIN" }, { status: 403 });
  }

  const route = path.map(encodeURIComponent).join("/");

  const token = await getSessionToken();
  const headers = new Headers({ Accept: "application/json" });
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const body = hasBody ? await request.text() : "";
  if (body) headers.set("Content-Type", "application/json");

  const search = new URL(request.url).search;
  const upstream = await forwardToApi(`${route}${search}`, {
    method: request.method,
    headers,
    body: body || undefined,
    cache: "no-store",
    redirect: "manual",
  });

  // ریدایرکت ۳xx بک‌اند (مثل payments/callback) باید با Location به مرورگر برسد،
  // نه اینکه سرور Next پنهانی دنبالش برود
  if (upstream.status >= 300 && upstream.status < 400) {
    const location = upstream.headers.get("Location");
    if (location) return new NextResponse(null, { status: upstream.status, headers: { Location: location } });
  }

  const responseHeaders = new Headers({ "Content-Type": upstream.headers.get("Content-Type") ?? "application/json" });
  // هدرهای معنادار بک‌اند (مثل Retry-After در ۴۲۹، Content-Disposition در دانلود و Cache-Control) به مرورگر برسند
  for (const name of ["Retry-After", "Content-Disposition", "Cache-Control"]) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }

  const response = new NextResponse(upstream.status === 204 ? null : upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });

  if (upstream.status === 401 && token) clearSessionCookie(response, request);
  return response;
}

export { proxyToApi as GET, proxyToApi as POST, proxyToApi as PUT, proxyToApi as PATCH, proxyToApi as DELETE };

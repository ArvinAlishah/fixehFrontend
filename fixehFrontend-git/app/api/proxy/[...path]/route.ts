import { NextResponse } from "next/server";
import { isIP } from "node:net";
import { forwardToApi } from "@/lib/api";
import { isSameOrigin } from "@/lib/same-origin";
import { getSessionToken } from "@/lib/session";

// فهرست مجاز صریح برای auth/* از سمت مرورگر: فقط مسیرهای خواندنی.
// ورود، ثبت‌نام، تغییر نقش، تغییر رمز و خروج فقط از مسیرهای اختصاصی BFF انجام می‌شوند تا توکن هرگز به مرورگر نرسد.
const ALLOWED_AUTH_ROUTES = new Set(["auth/roles"]);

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

// فقط IP معتبر از زنجیره‌ی X-Forwarded-For/X-Real-IP نگه داشته می‌شود تا هدر خام و جعل‌شده به بک‌اند نرسد.
function sanitizedForwardedFor(request: Request): string | null {
  const candidates = [
    ...(request.headers.get("x-forwarded-for") ?? "").split(","),
    request.headers.get("x-real-ip") ?? "",
  ];
  for (const token of candidates) {
    const raw = token.trim();
    if (!raw) continue;
    let candidate = raw;
    if (raw.startsWith("[") && raw.includes("]")) {
      candidate = raw.slice(1, raw.indexOf("]"));
    } else if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(raw)) {
      candidate = raw.slice(0, raw.lastIndexOf(":"));
    }
    if (isIP(candidate)) return candidate;
  }
  return null;
}

// فقط ریدایرکت نسبی یا هم‌مبدأ با همین سایت پذیرفته می‌شود؛ Location بیرونی/مشکوک حذف می‌شود.
function safeRedirectLocation(location: string, requestUrl: string): string | null {
  const trimmed = location.trim();
  if (!trimmed || trimmed.startsWith("//") || /[\u0000-\u001f\u007f\\]/.test(trimmed)) return null;
  try {
    const base = new URL(requestUrl);
    const resolved = new URL(trimmed, base);
    if (resolved.origin !== base.origin) return null;
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return null;
  }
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
  const forwardedFor = sanitizedForwardedFor(request);
  if (forwardedFor) headers.set("X-Forwarded-For", forwardedFor);

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  const body = hasBody ? await request.text() : "";
  if (body) headers.set("Content-Type", "application/json");

  const search = new URL(request.url).search;
  const upstream = await forwardToApi(
    `${route}${search}`,
    {
      method: request.method,
      headers,
      body: body || undefined,
      cache: "no-store",
      redirect: "manual",
    },
    { signal: request.signal },
  );

  // ریدایرکت ۳xx بک‌اند (مثل payments/callback) با Location امن به مرورگر می‌رسد،
  // نه اینکه سرور Next پنهانی دنبالش برود
  if (upstream.status >= 300 && upstream.status < 400) {
    const location = upstream.headers.get("Location");
    const redirectHeaders = new Headers();
    const safeLocation = location ? safeRedirectLocation(location, request.url) : null;
    if (safeLocation) redirectHeaders.set("Location", safeLocation);
    if (token) redirectHeaders.set("Cache-Control", "no-store");
    return new NextResponse(null, { status: upstream.status, headers: redirectHeaders });
  }

  const responseHeaders = new Headers({ "Content-Type": upstream.headers.get("Content-Type") ?? "application/json" });
  // هدرهای معنادار بک‌اند (مثل Retry-After در ۴۲۹، Content-Disposition در دانلود و Cache-Control) به مرورگر برسند
  for (const name of ["Retry-After", "Content-Disposition", "Cache-Control"]) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders.set(name, value);
  }
  // پاسخ‌های نشست‌دار هرگز نباید در کش مرورگر/پروکسی ذخیره شوند.
  if (token) responseHeaders.set("Cache-Control", "no-store");

  const response = new NextResponse(upstream.status === 204 ? null : upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });

  // 401 به‌تنهایی کوکی را پاک نمی‌کند: پاسخ دیررس یک درخواست قدیمی نباید نشست تازه را حذف کند.
  return response;
}

export { proxyToApi as GET, proxyToApi as POST, proxyToApi as PUT, proxyToApi as PATCH, proxyToApi as DELETE };

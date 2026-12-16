import { NextResponse } from "next/server";
import { forwardToApi } from "@/lib/api";
import { clearSessionCookie, getSessionToken } from "@/lib/session";

// ورود و ثبت‌نام فقط از مسیرهای BFF انجام می‌شوند تا توکن هرگز به مرورگر نرسد.
const BLOCKED_ROUTES = new Set(["auth/login", "auth/register", "auth/select-role", "auth/switch-role"]);

type ProxyContext = { params: Promise<{ path: string[] }> };

async function proxyToApi(request: Request, context: ProxyContext) {
  const { path } = await context.params;

  if (BLOCKED_ROUTES.has(path.join("/"))) {
    return NextResponse.json({ title: "مسیر مورد نظر پیدا نشد", code: "NOT_FOUND" }, { status: 404 });
  }

  // دروازه‌ی هوش مصنوعی (api/ai/*) فقط با کلید fxai_ کار می‌کند، نه با کوکی نشست کاربر؛
  // از مرورگر قابل فراخوانی نیست تا کلیدهای ادمین به دست کاربران نرسد.
  if (path[0] === "ai") {
    return NextResponse.json({ title: "مسیر مورد نظر پیدا نشد", code: "NOT_FOUND" }, { status: 404 });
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

  const response = new NextResponse(upstream.status === 204 ? null : upstream.body, {
    status: upstream.status,
    headers: { "Content-Type": upstream.headers.get("Content-Type") ?? "application/json" },
  });

  if (upstream.status === 401 && token) clearSessionCookie(response);
  return response;
}

export { proxyToApi as GET, proxyToApi as POST, proxyToApi as PUT, proxyToApi as DELETE };

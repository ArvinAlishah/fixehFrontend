import "server-only";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { AUTH_COOKIE_NAME } from "./config";

export async function getSessionToken(): Promise<string | null> {
  return (await cookies()).get(AUTH_COOKIE_NAME)?.value ?? null;
}

export async function isSignedIn(): Promise<boolean> {
  return (await getSessionToken()) !== null;
}

// نقش فعال را از payload توکن JWT می‌خوانیم تا ناوبری بدون درخواست اضافه به بک‌اند نقش‌آگاه باشد.
export async function getSessionRole(): Promise<string | null> {
  const token = await getSessionToken();
  const payload = token?.split(".")[1];
  if (!payload) return null;
  try {
    const normalized = payload.replace(/-/g, "+").replace(/_/g, "/");
    const data = JSON.parse(Buffer.from(normalized, "base64").toString("utf8")) as Record<string, unknown>;
    const role =
      data["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"] ??
      data.role ??
      data["http://schemas.microsoft.com/ws/2008/06/identity/claims/role".toLowerCase()];
    return typeof role === "string" ? role : Array.isArray(role) && typeof role[0] === "string" ? role[0] : null;
  } catch {
    return null;
  }
}

// کوکی فقط روی HTTPS واقعی Secure است (پروکسی x-forwarded-proto یا پروتکل خود درخواست)؛
// روی HTTP ساده (پیش‌نمایش/تست داخلی) Secure نمی‌شود وگرنه مرورگر کوکی را دور می‌ریزد و ورود کار نمی‌کند.
function isSecureRequest(request: Request | undefined): boolean {
  if (!request) return false;
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  const protocol = forwarded || new URL(request.url).protocol.replace(":", "").toLowerCase();
  return protocol === "https";
}

export function attachSessionCookie(response: NextResponse, token: string, expiresAt: string, request?: Request): void {
  const expiry = new Date(expiresAt);
  // تاریخ نامعتبر نباید cookies.set را بشکند و ورود موفق را به ۵۰۰ تبدیل کند؛ در آن صورت کوکی نشست موقت می‌شود
  const validExpiry = !Number.isNaN(expiry.getTime());
  response.cookies.set(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isSecureRequest(request),
    sameSite: "lax",
    path: "/",
    ...(validExpiry ? { expires: expiry } : {}),
  });
}

export function clearSessionCookie(response: NextResponse, request?: Request): void {
  response.cookies.set(AUTH_COOKIE_NAME, "", {
    httpOnly: true,
    secure: isSecureRequest(request),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

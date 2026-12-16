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

// پرچم Secure از پروتکل درخواست گرفته می‌شود تا ورود روی HTTP شبکه‌ی داخلی (IP محلی) هم کار کند
function isSecureRequest(request: Request | undefined): boolean {
  if (!request) return process.env.NODE_ENV === "production";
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

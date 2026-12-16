import { NextResponse } from "next/server";
import { forwardToApi } from "@/lib/api";
import { attachSessionCookie, clearSessionCookie, getSessionToken } from "@/lib/session";
import type { LoginResponse } from "@/lib/types";

const UNKNOWN_ERROR = { title: "خطایی رخ داد. لطفاً دوباره تلاش کنید.", code: "UNKNOWN" };

// توکن جدید فقط داخل کوکی httpOnly قرار می‌گیرد و هرگز به مرورگر برگردانده نمی‌شود.
export async function POST(request: Request) {
  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json({ title: "نشست شما پایان یافته است.", code: "UNAUTHORIZED" }, { status: 401 });
  }

  const upstream = await forwardToApi("auth/switch-role", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: await request.text(),
    cache: "no-store",
  });

  const payload = await upstream.json().catch(() => null);

  if (!upstream.ok) {
    const response = NextResponse.json(payload ?? UNKNOWN_ERROR, { status: upstream.status });
    if (upstream.status === 401) clearSessionCookie(response);
    return response;
  }

  const result = payload as LoginResponse;
  const response = NextResponse.json({ requiresRoleSelection: false, role: result.role, roles: result.roles });
  if (result.accessToken && result.expiresAt) {
    attachSessionCookie(response, result.accessToken, result.expiresAt);
  }
  return response;
}

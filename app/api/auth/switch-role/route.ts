import { NextResponse } from "next/server";
import { forwardToApi } from "@/lib/api";
import { hasValidRoleResult } from "@/lib/auth-response";
import { isSameOrigin } from "@/lib/same-origin";
import { attachSessionCookie, getSessionToken } from "@/lib/session";
import type { LoginResponse } from "@/lib/types";

const UNKNOWN_ERROR = { title: "خطایی رخ داد. لطفاً دوباره تلاش کنید.", code: "UNKNOWN" };

// توکن جدید فقط داخل کوکی httpOnly قرار می‌گیرد و هرگز به مرورگر برگردانده نمی‌شود.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ title: "درخواست از منبع نامعتبر است.", code: "INVALID_ORIGIN" }, { status: 403 });
  }
  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json({ title: "نشست شما پایان یافته است.", code: "UNAUTHORIZED" }, { status: 401 });
  }

  const upstream = await forwardToApi(
    "auth/switch-role",
    {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: await request.text(),
      cache: "no-store",
    },
    { signal: request.signal },
  );

  const payload = await upstream.json().catch(() => null);

  if (!upstream.ok) {
    return NextResponse.json(payload ?? UNKNOWN_ERROR, { status: upstream.status, headers: { "Cache-Control": "no-store" } });
  }

  // بدنه‌ی 200 ولی نامعتبر (خالی یا غیر JSON) نباید مسیر را با TypeError به 500 برساند
  if (!payload || typeof payload !== "object") {
    return NextResponse.json(UNKNOWN_ERROR, { status: 502 });
  }

  const result = payload as LoginResponse;
  if (
    typeof result.accessToken !== "string" ||
    !result.accessToken ||
    typeof result.expiresAt !== "string" ||
    !result.expiresAt ||
    !hasValidRoleResult(result)
  ) {
    return NextResponse.json(UNKNOWN_ERROR, { status: 502, headers: { "Cache-Control": "no-store" } });
  }

  const response = NextResponse.json(
    { requiresRoleSelection: false, role: result.role, roles: result.roles },
    { headers: { "Cache-Control": "no-store" } },
  );
  attachSessionCookie(response, result.accessToken, result.expiresAt, request);
  return response;
}

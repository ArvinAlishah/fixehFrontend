import { NextResponse } from "next/server";
import { forwardToApi } from "@/lib/api";
import { toAuthClientResponse } from "@/lib/auth-response";
import { isSameOrigin } from "@/lib/same-origin";
import { getSessionToken } from "@/lib/session";

// تغییر رمز، توکن فعلی را باطل و توکن تازه برمی‌گرداند؛ کوکی نشست همین‌جا چرخانده می‌شود.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ title: "درخواست از منبع نامعتبر است.", code: "INVALID_ORIGIN" }, { status: 403 });
  }

  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json(
      { title: "برای تغییر رمز باید وارد حساب خود شوید.", code: "UNAUTHENTICATED" },
      { status: 401 },
    );
  }

  const upstream = await forwardToApi(
    "auth/change-password",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: await request.text(),
      cache: "no-store",
    },
    { signal: request.signal },
  );

  // اگر تغییر رمز موفق بود، توکن تازه در کوکی httpOnly جایگزین می‌شود؛
  // اگر ناموفق بود، کوکی فعلی سر جای خودش می‌ماند.
  return toAuthClientResponse(upstream, request);
}

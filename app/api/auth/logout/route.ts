import { NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/same-origin";
import { clearSessionCookie } from "@/lib/session";

// خروج عادی فقط کوکی همین مرورگر را پاک می‌کند؛ logout-all مخصوص خروج اضطراری از همه دستگاه‌هاست.
export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ title: "درخواست از منبع نامعتبر است.", code: "INVALID_ORIGIN" }, { status: 403 });
  }
  const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  clearSessionCookie(response, request);
  return response;
}

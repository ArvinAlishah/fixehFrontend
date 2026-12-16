import { NextResponse } from "next/server";
import { forwardToApi } from "@/lib/api";
import { clearSessionCookie, getSessionToken } from "@/lib/session";

export async function POST(request: Request) {
  const token = await getSessionToken();
  if (token) {
    // ابطال توکن در بک‌اند تا JWT کپی‌شده تا زمان انقضا معتبر نماند
    await forwardToApi("auth/logout-all", {
      method: "POST",
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  }
  const response = NextResponse.json({ ok: true });
  clearSessionCookie(response, request);
  return response;
}

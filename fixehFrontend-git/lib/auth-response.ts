import "server-only";
import { NextResponse } from "next/server";
import { forwardToApi } from "./api";
import { readApiError } from "./errors";
import { isSameOrigin } from "./same-origin";
import { attachSessionCookie, clearSessionCookie } from "./session";
import type { AuthClientResponse, LoginResponse } from "./types";

export function hasValidRoleResult(data: LoginResponse): boolean {
  return (
    Array.isArray(data.roles) &&
    data.roles.every((role) => typeof role === "string") &&
    typeof data.role === "string" &&
    data.role.length > 0 &&
    data.roles.includes(data.role)
  );
}

export async function proxyAuthJson(request: Request, apiPath: string, clearPriorSessionForRoleChoice = false): Promise<NextResponse> {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ title: "درخواست از منبع نامعتبر است.", code: "INVALID_ORIGIN" }, { status: 403 });
  }
  const body = await request.text();
  const upstream = await forwardToApi(
    apiPath,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body,
      cache: "no-store",
    },
    { signal: request.signal },
  );
  return toAuthClientResponse(upstream, request, clearPriorSessionForRoleChoice);
}

// توکن هرگز به مرورگر برگردانده نمی‌شود؛ فقط در کوکی httpOnly قرار می‌گیرد.
export async function toAuthClientResponse(upstream: Response, request?: Request, clearPriorSessionForRoleChoice = false): Promise<NextResponse> {
  if (!upstream.ok) {
    const error = await readApiError(upstream);
    return NextResponse.json({ title: error.message, code: error.code }, { status: error.status });
  }

  const data = (await upstream.json()) as LoginResponse;

  if (data.requiresRoleSelection) {
    const response = NextResponse.json({
      requiresRoleSelection: true,
      ticket: data.ticket,
      roles: data.roles,
    } satisfies AuthClientResponse, { headers: { "Cache-Control": "no-store" } });
    // پس از تأیید رمز حساب جدید، نشست قدیمی تا زمان انتخاب نقش باقی نمی‌ماند.
    if (clearPriorSessionForRoleChoice && request) clearSessionCookie(response, request);
    return response;
  }

  if (!data.accessToken || !data.expiresAt) {
    return NextResponse.json(
      { title: "پاسخ نامعتبر از سرور دریافت شد", code: "INVALID_RESPONSE" },
      { status: 502 },
    );
  }

  if (!hasValidRoleResult(data)) {
    return NextResponse.json(
      { title: "پاسخ نامعتبر از سرور دریافت شد", code: "INVALID_RESPONSE" },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }

  const response = NextResponse.json({
    requiresRoleSelection: false,
    role: data.role,
    roles: data.roles,
  } satisfies AuthClientResponse, { headers: { "Cache-Control": "no-store, max-age=0" } });
  attachSessionCookie(response, data.accessToken, data.expiresAt, request);
  return response;
}

import "server-only";
import { NextResponse } from "next/server";
import { forwardToApi } from "./api";
import { readApiError } from "./errors";
import { attachSessionCookie } from "./session";
import type { AuthClientResponse, LoginResponse } from "./types";

export async function proxyAuthJson(request: Request, apiPath: string): Promise<NextResponse> {
  const body = await request.text();
  const upstream = await forwardToApi(apiPath, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body,
    cache: "no-store",
  });
  return toAuthClientResponse(upstream, request);
}

// توکن هرگز به مرورگر برگردانده نمی‌شود؛ فقط در کوکی httpOnly قرار می‌گیرد.
export async function toAuthClientResponse(upstream: Response, request?: Request): Promise<NextResponse> {
  if (!upstream.ok) {
    const error = await readApiError(upstream);
    return NextResponse.json({ title: error.message, code: error.code }, { status: error.status });
  }

  const data = (await upstream.json()) as LoginResponse;

  if (data.requiresRoleSelection) {
    return NextResponse.json({
      requiresRoleSelection: true,
      ticket: data.ticket,
      roles: data.roles,
    } satisfies AuthClientResponse);
  }

  if (!data.accessToken || !data.expiresAt) {
    return NextResponse.json(
      { title: "پاسخ نامعتبر از سرور دریافت شد", code: "INVALID_RESPONSE" },
      { status: 502 },
    );
  }

  const response = NextResponse.json({
    requiresRoleSelection: false,
    role: data.role,
    roles: data.roles,
  } satisfies AuthClientResponse);
  attachSessionCookie(response, data.accessToken, data.expiresAt, request);
  return response;
}

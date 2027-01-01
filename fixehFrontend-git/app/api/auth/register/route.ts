import { NextResponse } from "next/server";
import { forwardToApi } from "@/lib/api";
import { toAuthClientResponse } from "@/lib/auth-response";
import { isSameOrigin } from "@/lib/same-origin";

// هم‌اندازه با مسیر آپلود: فرم ثبت‌نام می‌تواند عکس پروفایل داشته باشد
const MAX_BYTES = 5 * 1024 * 1024;

function problem(message: string, code: string, status: number) {
  return NextResponse.json({ title: message, code }, { status });
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return problem("درخواست از منبع نامعتبر است.", "INVALID_ORIGIN", 403);

  // قبل از خواندن بدنه، حجم اعلام‌شده بررسی می‌شود
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BYTES + 512 * 1024) return problem("حجم فایل ارسالی بیشتر از حد مجاز است.", "FILE_TOO_LARGE", 413);

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return problem("درخواست ثبت‌نام معتبر نیست.", "INVALID_REQUEST", 400);
  }

  const upstream = await forwardToApi(
    "auth/register",
    {
      method: "POST",
      headers: { Accept: "application/json" },
      body: formData,
      cache: "no-store",
    },
    { signal: request.signal },
  );
  return toAuthClientResponse(upstream, request);
}

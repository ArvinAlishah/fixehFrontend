import { NextResponse } from "next/server";
import { forwardToApi } from "@/lib/api";
import { clearSessionCookie, getSessionToken } from "@/lib/session";

// آپلود عکس از مرورگر به بک‌اند. بدنه‌ی multipart است، پس از پروکسی عمومی (که JSON می‌خواند) جداست.
// توکن فقط سمت سرور به درخواست اضافه می‌شود و به مرورگر نمی‌رسد.
const KINDS = new Set(["avatar", "listing", "club", "court", "product", "slide"]);
const MAX_BYTES = 5 * 1024 * 1024;
const EXTENSIONS: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };

type UploadContext = { params: Promise<{ kind: string }> };

function problem(message: string, code: string, status: number) {
  return NextResponse.json({ title: message, code }, { status });
}

export async function POST(request: Request, context: UploadContext) {
  const { kind } = await context.params;
  if (!KINDS.has(kind)) return problem("مسیر مورد نظر پیدا نشد", "NOT_FOUND", 404);

  const token = await getSessionToken();
  if (!token) return problem("برای آپلود باید وارد شوید.", "UNAUTHORIZED", 401);

  // قبل از خواندن بدنه، حجم اعلام‌شده بررسی می‌شود
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BYTES + 512 * 1024) return problem("حجم عکس بیشتر از ۵ مگابایت است.", "FILE_TOO_LARGE", 413);

  let incoming: FormData;
  try {
    incoming = await request.formData();
  } catch {
    return problem("درخواست آپلود معتبر نیست.", "INVALID_UPLOAD", 400);
  }

  const file = incoming.get("file");
  if (!(file instanceof File) || file.size === 0) return problem("فایلی انتخاب نشده است.", "INVALID_UPLOAD", 400);
  if (file.size > MAX_BYTES) return problem("حجم عکس بیشتر از ۵ مگابایت است.", "FILE_TOO_LARGE", 413);

  // نام فایل کاربر هرگز عبور داده نمی‌شود؛ فقط پسوند مطابق نوع فایل
  const extension = EXTENSIONS[file.type];
  if (!extension) return problem("فقط عکس JPG، PNG یا WebP مجاز است.", "INVALID_IMAGE", 415);

  const form = new FormData();
  form.set("file", file, `upload${extension}`);

  const upstream = await forwardToApi(`uploads/${kind}`, {
    method: "POST",
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    body: form,
    cache: "no-store",
  });

  const response = new NextResponse(upstream.body, {
    status: upstream.status,
    headers: { "Content-Type": upstream.headers.get("Content-Type") ?? "application/json" },
  });
  if (upstream.status === 401) clearSessionCookie(response, request);
  return response;
}

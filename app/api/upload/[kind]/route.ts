import { NextResponse } from "next/server";
import { forwardToApi } from "@/lib/api";
import { isSameOrigin } from "@/lib/same-origin";
import { getSessionToken } from "@/lib/session";

// آپلود عکس از مرورگر به بک‌اند. بدنه‌ی multipart است، پس از پروکسی عمومی (که JSON می‌خواند) جداست.
// توکن فقط سمت سرور به درخواست اضافه می‌شود و به مرورگر نمی‌رسد.
const KINDS = new Set(["avatar", "avatars", "icon", "icons", "listing", "club", "court", "product", "slide", "tournament"]);
const AVATAR_KINDS = new Set(["avatar", "avatars"]);
const ICON_KINDS = new Set(["icon", "icons"]);
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const MAX_ICON_BYTES = 512 * 1024;
const EXTENSIONS: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/svg+xml": ".svg",
};
const TYPE_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  svg: "image/svg+xml",
};

function imageExtension(file: File, allowSvg: boolean): string | null {
  const rawType = file.type.toLowerCase();
  const type = rawType === "image/jpg" || rawType === "image/pjpeg" ? "image/jpeg" : rawType;
  if (type === "image/svg+xml" && !allowSvg) return null;
  if (EXTENSIONS[type] && (allowSvg || type !== "image/svg+xml")) return EXTENSIONS[type];
  if (type && type !== "application/octet-stream") return null;
  const extension = file.name.toLowerCase().split(".").pop() ?? "";
  const fallbackType = TYPE_BY_EXTENSION[extension];
  if (!fallbackType || (fallbackType === "image/svg+xml" && !allowSvg)) return null;
  return EXTENSIONS[fallbackType] ?? null;
}

type UploadContext = { params: Promise<{ kind: string }> };

function problem(message: string, code: string, status: number) {
  return NextResponse.json({ title: message, code }, { status });
}

async function readFormDataWithLimit(request: Request, limit: number): Promise<FormData | "too_large" | null> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("multipart/form-data") || !request.body) return null;

  const reader = request.body.getReader();
  const chunks: ArrayBuffer[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel();
        return "too_large";
      }
      const copy = new Uint8Array(value.byteLength);
      copy.set(value);
      chunks.push(copy.buffer);
    }
    if (total === 0) return null;
    const multipart = new Response(new Blob(chunks), { headers: { "Content-Type": contentType } });
    return await multipart.formData();
  } catch {
    return null;
  }
}

export async function POST(request: Request, context: UploadContext) {
  if (!isSameOrigin(request)) return problem("درخواست از منبع نامعتبر است.", "INVALID_ORIGIN", 403);

  const { kind } = await context.params;
  if (!KINDS.has(kind)) return problem("مسیر مورد نظر پیدا نشد", "NOT_FOUND", 404);

  const token = await getSessionToken();
  if (!token) return problem("برای آپلود باید وارد شوید.", "UNAUTHORIZED", 401);

  const isIcon = ICON_KINDS.has(kind);
  const isAvatar = AVATAR_KINDS.has(kind);
  const maxBytes = isIcon ? MAX_ICON_BYTES : MAX_AVATAR_BYTES;
  const maxBodyBytes = maxBytes + 512 * 1024;

  // قبل از خواندن بدنه، حجم اعلام‌شده بررسی می‌شود
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > maxBodyBytes) {
    return problem(
      isIcon ? "حجم آیکون بیشتر از ۵۱۲ کیلوبایت است." : "حجم عکس بیشتر از ۵ مگابایت است.",
      "FILE_TOO_LARGE",
      413,
    );
  }

  const incoming = await readFormDataWithLimit(request, maxBodyBytes);
  if (incoming === "too_large") {
    return problem(
      isIcon ? "حجم آیکون بیشتر از ۵۱۲ کیلوبایت است." : "حجم عکس بیشتر از ۵ مگابایت است.",
      "FILE_TOO_LARGE",
      413,
    );
  }
  if (!incoming) return problem("درخواست آپلود معتبر نیست.", "INVALID_UPLOAD", 400);

  const file = incoming.get("file");
  if (!(file instanceof File) || file.size === 0) return problem("فایلی انتخاب نشده است.", "INVALID_UPLOAD", 400);
  if (file.size > maxBytes) {
    return problem(
      isIcon ? "حجم آیکون بیشتر از ۵۱۲ کیلوبایت است." : "حجم عکس بیشتر از ۵ مگابایت است.",
      "FILE_TOO_LARGE",
      413,
    );
  }

  // نام فایل کاربر هرگز عبور داده نمی‌شود؛ فقط پسوند مطابق نوع فایل
  const extension = imageExtension(file, isIcon);
  if (!extension) {
    return problem(
      isIcon ? "فقط آیکون SVG، PNG یا WebP مجاز است." : "فقط عکس JPG، PNG یا WebP مجاز است.",
      "INVALID_IMAGE",
      415,
    );
  }

  const form = new FormData();
  form.set("file", file, `${isIcon ? "icon" : "upload"}${extension}`);

  const upstreamPath = isIcon ? "uploads/icon" : isAvatar ? "profile/avatar" : `uploads/${kind}`;
  const upstream = await forwardToApi(
    upstreamPath,
    {
      method: "POST",
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      body: form,
      cache: "no-store",
    },
    { timeoutMs: 120_000, signal: request.signal },
  );

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") ?? "application/json",
      "Cache-Control": "no-store",
    },
  });
}

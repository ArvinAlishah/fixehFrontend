import { NextResponse } from "next/server";
import { forwardToApi } from "@/lib/api";
import { isSameOrigin } from "@/lib/same-origin";
import { getSessionToken } from "@/lib/session";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_BODY_BYTES = MAX_BYTES + 512 * 1024;
const EXTENSIONS: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
const TYPE_BY_EXTENSION: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };

function imageExtension(file: File): string | null {
  const rawType = file.type.toLowerCase();
  const type = rawType === "image/jpg" || rawType === "image/pjpeg" ? "image/jpeg" : rawType;
  if (EXTENSIONS[type]) return EXTENSIONS[type];
  if (type && type !== "application/octet-stream") return null;
  const fallbackType = TYPE_BY_EXTENSION[file.name.toLowerCase().split(".").pop() ?? ""];
  return fallbackType ? EXTENSIONS[fallbackType] : null;
}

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

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return problem("درخواست از منبع نامعتبر است.", "INVALID_ORIGIN", 403);

  const token = await getSessionToken();
  if (!token) return problem("برای تغییر تصویر پروفایل باید وارد شوید.", "UNAUTHORIZED", 401);

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return problem("حجم تصویر بیشتر از ۵ مگابایت است.", "FILE_TOO_LARGE", 413);

  const incoming = await readFormDataWithLimit(request, MAX_BODY_BYTES);
  if (incoming === "too_large") return problem("حجم تصویر بیشتر از ۵ مگابایت است.", "FILE_TOO_LARGE", 413);
  if (!incoming) return problem("درخواست آپلود معتبر نیست.", "INVALID_UPLOAD", 400);

  const file = incoming.get("file");
  if (!(file instanceof File) || file.size === 0) return problem("فایلی انتخاب نشده است.", "INVALID_UPLOAD", 400);
  if (file.size > MAX_BYTES) return problem("حجم تصویر بیشتر از ۵ مگابایت است.", "FILE_TOO_LARGE", 413);

  const extension = imageExtension(file);
  if (!extension) return problem("فقط تصاویر JPG، PNG یا WebP مجاز است.", "INVALID_IMAGE", 415);

  const form = new FormData();
  form.set("file", file, `avatar${extension}`);

  const upstream = await forwardToApi(
    "profile/avatar",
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

export async function DELETE(request: Request) {
  if (!isSameOrigin(request)) return problem("درخواست از منبع نامعتبر است.", "INVALID_ORIGIN", 403);

  const token = await getSessionToken();
  if (!token) return problem("برای تغییر تصویر پروفایل باید وارد شوید.", "UNAUTHORIZED", 401);

  const upstream = await forwardToApi(
    "profile/avatar",
    {
      method: "DELETE",
      headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
      cache: "no-store",
    },
    { timeoutMs: 30_000, signal: request.signal },
  );

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") ?? "application/json",
      "Cache-Control": "no-store",
    },
  });
}

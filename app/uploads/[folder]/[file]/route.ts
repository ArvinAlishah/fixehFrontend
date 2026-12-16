import { API_BASE_URL } from "@/lib/config";

// نمایش عکس‌های آپلودشده از همین سایت (هم‌مبدأ). فایل از بک‌اند خوانده و بدون تغییر برگردانده می‌شود.
// فقط مسیر دقیق «/uploads/{پوشه‌ی مجاز}/{۳۲ کاراکتر hex}.webp» پذیرفته می‌شود؛
// پس نمی‌توان از این مسیر برای خواندن آدرس دلخواه (SSRF) یا فایل دیگر استفاده کرد.
const FOLDERS = new Set(["Profiles", "Clubs", "Courts", "Listings", "Products", "Slides"]);
const FILE_PATTERN = /^[0-9a-f]{32}\.webp$/;

type UploadContext = { params: Promise<{ folder: string; file: string }> };

export async function GET(_request: Request, context: UploadContext) {
  const { folder, file } = await context.params;
  if (!FOLDERS.has(folder) || !FILE_PATTERN.test(file)) return new Response("Not found", { status: 404 });

  let upstream: Response;
  try {
    upstream = await fetch(`${API_BASE_URL}/uploads/${folder}/${file}`, { next: { revalidate: 86400 } });
  } catch (error) {
    // در Production هم چاپ می‌شود وگرنه پیکربندی اشتباه دیده نمی‌شود
    console.error("[uploads] اتصال به بک‌اند ناموفق بود:", error);
    return new Response("Upstream unavailable", { status: 502 });
  }

  if (!upstream.ok) return new Response("Not found", { status: upstream.status === 404 ? 404 : 502 });

  return new Response(upstream.body, {
    headers: {
      "Content-Type": "image/webp",
      // نام فایل GUID و تغییرناپذیر است؛ کش بلندمدت امن است
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

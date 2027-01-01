import { API_BASE_URL } from "@/lib/config";

// نمایش عکس‌های آپلودشده از همین سایت (هم‌مبدأ). فایل از بک‌اند خوانده و بدون تغییر برگردانده می‌شود.
// فقط مسیر دقیق «/uploads/{پوشه‌ی مجاز}/{شناسه‌ی امن}.{پسوند مجاز}» پذیرفته می‌شود؛
// پس نمی‌توان از این مسیر برای خواندن آدرس دلخواه (SSRF) یا فایل دیگر استفاده کرد.
const FOLDERS = new Set([
  "avatars",
  "icons",
  "Profiles",
  "Clubs",
  "Courts",
  "Listings",
  "Products",
  "Slides",
  "TournamentBanners",
]);
const FILE_PATTERN = /^(?:[0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(jpg|jpeg|png|webp|svg)$/i;
const CONTENT_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  svg: "image/svg+xml",
};

type UploadContext = { params: Promise<{ folder: string; file: string }> };

export async function GET(_request: Request, context: UploadContext) {
  const { folder, file } = await context.params;
  const match = FILE_PATTERN.exec(file);
  const extension = match?.[1]?.toLowerCase();
  const contentType = extension ? CONTENT_TYPES[extension] : undefined;
  // SVG فقط برای آیکون‌های آپلودی پذیرفته می‌شود.
  const svgAllowed = extension !== "svg" || folder === "icons";
  if (!FOLDERS.has(folder) || !contentType || !svgAllowed) return new Response("Not found", { status: 404 });

  let upstream: Response;
  try {
    upstream = await fetch(`${API_BASE_URL}/uploads/${folder}/${file}`, { next: { revalidate: 86400 } });
  } catch (error) {
    // در Production هم چاپ می‌شود وگرنه پیکربندی اشتباه دیده نمی‌شود
    console.error("[uploads] اتصال به بک‌اند ناموفق بود:", error);
    return new Response("Upstream unavailable", { status: 502 });
  }

  if (!upstream.ok) return new Response("Not found", { status: upstream.status === 404 ? 404 : 502 });

  const headers: Record<string, string> = {
    "Content-Type": contentType,
    // نام فایل GUID و تغییرناپذیر است؛ کش بلندمدت امن است
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
  };
  if (extension === "svg") headers["Content-Security-Policy"] = "sandbox";

  return new Response(upstream.body, { headers });
}

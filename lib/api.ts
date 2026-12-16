import "server-only";
import { API_BASE_URL } from "./config";
import { readApiError } from "./errors";

export function apiUrl(pathWithQuery: string): string {
  // فایل‌های env در سرور واقعی الزامی است؛ سکوت نکنیم و همان اول خطا بدهیم
  if (process.env.NODE_ENV === "production" && !process.env.API_BASE_URL) {
    throw new Error("API_BASE_URL در محیط Production تنظیم نشده است (آدرس بک‌اند).");
  }
  return `${API_BASE_URL}/api/${pathWithQuery.replace(/^\/+/, "")}`;
}

// برای صفحات عمومی که در سرور رندر می‌شوند؛ 404 به معنای «پیدا نشد» است و null برمی‌گردد.
export async function fetchPublic<T>(pathWithQuery: string, revalidateSeconds = 60): Promise<T | null> {
  const response = await fetch(apiUrl(pathWithQuery), { next: { revalidate: revalidateSeconds } });
  if (response.status === 404) return null;
  if (!response.ok) throw await readApiError(response);
  return (await response.json()) as T;
}

// اگر بک‌اند در دسترس نباشد، به‌جای خطای خام، پاسخ 503 استاندارد برگردانده می‌شود.
export async function forwardToApi(pathWithQuery: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(apiUrl(pathWithQuery), init);
  } catch (error) {
    // علت واقعی (قطع‌بودن بک‌اند، گواهی، پورت اشتباه، API_BASE_URL تنظیم‌نشده) در کنسول سرور Next چاپ می‌شود؛
    // در Production هم چاپ می‌شود وگرنه پیکربندی اشتباه دیده نمی‌شود (بدون هیچ داده‌ی محرمانه).
    console.error(`[api] اتصال به ${apiUrl(pathWithQuery)} ناموفق بود:`, error);
    return Response.json(
      { title: "سرور در دسترس نیست. کمی بعد دوباره تلاش کنید.", code: "UPSTREAM_UNAVAILABLE" },
      { status: 503 },
    );
  }
}

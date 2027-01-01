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

// داده‌های زنده‌ی پنل مدیریت (زمین‌ها، باشگاه‌ها، مسابقات، تورنمنت‌ها، ورزش‌ها و شهرها) بدون کش سرور.
export async function fetchPublicLive<T>(pathWithQuery: string): Promise<T | null> {
  const response = await fetch(apiUrl(pathWithQuery), { cache: "no-store" });
  if (response.status === 404) return null;
  if (!response.ok) throw await readApiError(response);
  return (await response.json()) as T;
}

type ForwardOptions = {
  timeoutMs?: number;
  signal?: AbortSignal;
};

// اگر بک‌اند در دسترس نباشد، به‌جای خطای خام، پاسخ 503 استاندارد برگردانده می‌شود.
export async function forwardToApi(
  pathWithQuery: string,
  init: RequestInit = {},
  options: ForwardOptions = {},
): Promise<Response> {
  let url: string | null = null;
  try {
    url = apiUrl(pathWithQuery);
    const timeout = AbortSignal.timeout(options.timeoutMs ?? 20_000);
    const clientSignals = [options.signal, init.signal].filter((signal): signal is AbortSignal => Boolean(signal));
    const signal = AbortSignal.any([timeout, ...clientSignals]);
    return await fetch(url, { ...init, signal });
  } catch (error) {
    const clientAborted = Boolean(options.signal?.aborted || init.signal?.aborted);
    if (!clientAborted) {
      // query string ممکن است داده‌ی کاربر باشد؛ فقط مسیر را لاگ می‌کنیم.
      const safeUrl = url?.split("?")[0] ?? "API_BASE_URL نامعتبر";
      console.error(`[api] اتصال به ${safeUrl} ناموفق بود:`, error);
    }
    return Response.json(
      { title: "سرور در دسترس نیست. کمی بعد دوباره تلاش کنید.", code: "UPSTREAM_UNAVAILABLE" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

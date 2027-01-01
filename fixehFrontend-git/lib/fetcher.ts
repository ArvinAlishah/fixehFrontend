import { readApiError } from "./errors";

export function proxyPath(pathWithQuery: string): string {
  return `/api/proxy/${pathWithQuery}`;
}

// فقط وقتی خود نشست نامعتبر است کاربر به ورود می‌رود. اگر یک endpoint تکی 401 بدهد ولی نشست سالم باشد،
// هدایت انجام نمی‌شود (وگرنه حلقه‌ی «ورود ← پنل ← ورود» ساخته می‌شود). چند درخواست هم‌زمان هم فقط یک بار بررسی می‌شوند.
let sessionCheck: Promise<void> | null = null;

function handleUnauthorized(): void {
  if (typeof window === "undefined" || sessionCheck || window.location.pathname === "/login") return;
  sessionCheck = fetch(proxyPath("auth/roles"), { cache: "no-store" })
    .then((response) => {
      if (response.status !== 401) {
        sessionCheck = null;
        return;
      }
      const current = window.location.pathname + window.location.search;
      const suffix = current !== "/" ? `?next=${encodeURIComponent(current)}` : "";
      window.location.assign(`/login${suffix}`);
    })
    .catch(() => {
      sessionCheck = null;
    });
}

export async function apiFetcher<T>(url: string): Promise<T> {
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (response.status === 401) handleUnauthorized();
  if (!response.ok) throw await readApiError(response);
  return (await response.json()) as T;
}

type MutationMethod = "POST" | "PUT" | "PATCH" | "DELETE";

export async function apiMutate<T>(path: string, body?: unknown, method: MutationMethod = "POST", basePath = proxyPath("")): Promise<T> {
  const hasBody = body !== undefined;
  const response = await fetch(`${basePath}${path}`, {
    method,
    headers: hasBody
      ? { Accept: "application/json", "Content-Type": "application/json" }
      : { Accept: "application/json" },
    body: hasBody ? JSON.stringify(body) : undefined,
  });
  if (response.status === 401) handleUnauthorized();
  if (!response.ok) throw await readApiError(response);
  if (response.status === 204) return undefined as T;
  // پاسخ موفق ولی با بدنه‌ی خالی یا غیر JSON نباید بعد از انجام موفقیت‌آمیز تغییر، خطای SyntaxError بدهد
  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

"use client";

import { useSWRConfig } from "swr";
import { apiMutate, proxyPath } from "@/lib/fetcher";

// بعد از هر اقدام ادمین، همه‌ی لیست‌های همان بخش دوباره خوانده می‌شوند
export function useAdminMutation(section: string) {
  const { mutate } = useSWRConfig();
  const prefix = proxyPath(`admin/${section}`);
  const refresh = () => mutate((key) => typeof key === "string" && key.startsWith(prefix));

  return async function run(path: string, body?: unknown, method: "POST" | "PUT" | "DELETE" = "POST") {
    await apiMutate(path, body, method);
    await refresh();
  };
}

export function toQuery(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

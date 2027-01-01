"use client";

import { useSyncExternalStore } from "react";

const KEY = "fixeh-theme";
const LEGACY_KEY = "theme";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
  return () => observer.disconnect();
}

function applyDom(dark: boolean) {
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.setAttribute("data-theme", dark ? "dark" : "light");
  root.style.colorScheme = dark ? "dark" : "light";
  document.body?.classList.toggle("light-theme", !dark);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", dark ? "#0B0C0E" : "#F3F4F6");
}

export function useIsDark(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => document.documentElement.classList.contains("dark"),
    () => true,
  );
}

export function toggleTheme() {
  applyTheme(!document.documentElement.classList.contains("dark"));
}

export function readStoredTheme(): "dark" | "light" | null {
  try {
    const value = localStorage.getItem(KEY) ?? localStorage.getItem(LEGACY_KEY);
    return value === "dark" || value === "light" ? value : null;
  } catch {
    return null;
  }
}

export function applyTheme(dark: boolean) {
  applyDom(dark);
  try {
    localStorage.setItem(KEY, dark ? "dark" : "light");
    // کلید قدیمی برای سازگاری با نسخه‌های قبلی هم به‌روز می‌شود
    localStorage.setItem(LEGACY_KEY, dark ? "dark" : "light");
  } catch {
    /* حالت خصوصی مرورگر: تغییر تم برای همین بازدید کار می‌کند */
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== KEY && event.key !== LEGACY_KEY) return;
    if (event.newValue === "dark" || event.newValue === "light") {
      applyDom(event.newValue === "dark");
    }
  });
}

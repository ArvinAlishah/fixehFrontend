"use client";

import { useSyncExternalStore } from "react";

const KEY = "theme";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}

export function useIsDark(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );
}

export function applyTheme(dark: boolean) {
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
  document.body?.classList.toggle("light-theme", !dark);
  try {
    localStorage.setItem(KEY, dark ? "dark" : "light");
  } catch {
    /* حالت خصوصی مرورگر: تغییر تم برای همین بازدید کار می‌کند */
  }
}

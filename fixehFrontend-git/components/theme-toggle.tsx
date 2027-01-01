"use client";

import { applyTheme, useIsDark } from "@/lib/use-theme";

export function ThemeToggle() {
  const isDark = useIsDark();
  const label = isDark ? "تغییر به حالت روشن" : "تغییر به حالت تاریک";

  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={() => applyTheme(!isDark)}
      aria-label={label}
      title={label}
      aria-pressed={!isDark}
    >
      <svg className="icon-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
      </svg>
      <svg className="icon-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      </svg>
    </button>
  );
}

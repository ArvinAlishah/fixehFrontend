"use client";

import { useRef, type ReactNode } from "react";

// قفسه‌ی افقی زمین‌ها (مثل ردیف ویدیوها)؛ با دکمه یا کشیدن انگشت جابه‌جا می‌شود
export function CourtShelf({ children, label }: { children: ReactNode; label: string }) {
  const ref = useRef<HTMLUListElement>(null);

  function scroll(direction: 1 | -1) {
    const el = ref.current;
    if (!el) return;
    const rtl = getComputedStyle(el).direction === "rtl" ? -1 : 1;
    el.scrollBy({ left: rtl * direction * Math.max(280, el.clientWidth * 0.8), behavior: "smooth" });
  }

  return (
    <div className="sf-shelf">
      <div className="sf-shelf-nav">
        <button type="button" className="icon-btn" onClick={() => scroll(-1)} aria-label="قبلی"><span className="dir-icon dir-icon-forward" aria-hidden="true">‹</span></button>
        <button type="button" className="icon-btn" onClick={() => scroll(1)} aria-label="بعدی"><span className="dir-icon dir-icon-forward" aria-hidden="true">›</span></button>
      </div>
      <ul className="sf-court-grid sf-shelf-track" ref={ref} aria-label={label}>{children}</ul>
    </div>
  );
}

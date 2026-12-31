"use client";

import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { scrollToSection } from "./storefront-actions";

export type StorefrontTabItem = { id: string; label: string };

type StorefrontTabsProps = { items: StorefrontTabItem[] };

export function StorefrontTabs({ items }: StorefrontTabsProps) {
  const [activeId, setActiveId] = useState(items[0]?.id ?? "");
  const [hidden, setHidden] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const lastYRef = useRef(0);
  const ids = useMemo(() => items.map((item) => item.id), [items]);

  useEffect(() => {
    if (ids.length === 0) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      const delta = y - lastYRef.current;
      const activeElement = document.activeElement as HTMLElement | null;
      const keyboardFocusInside =
        Boolean(listRef.current?.contains(activeElement)) && Boolean(activeElement?.matches(":focus-visible"));
      if (y < 160) {
        setHidden(false);
      } else if (delta > 9 && !keyboardFocusInside) {
        setHidden(true);
      } else if (delta < -9) {
        setHidden(false);
      }
      lastYRef.current = y;
      const offset = 132;
      let current = ids[0];
      for (const id of ids) {
        const element = document.getElementById(id);
        if (!element) continue;
        if (element.getBoundingClientRect().top - offset <= 0) current = id;
      }
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atBottom) current = ids[ids.length - 1];
      setActiveId(current);
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [ids]);

  useEffect(() => {
    const container = listRef.current;
    if (!container) return;
    const active = container.querySelector<HTMLElement>(`[data-tab="${activeId}"]`);
    if (!active) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const left = active.offsetLeft - container.offsetLeft - container.clientWidth / 2 + active.clientWidth / 2;
    container.scrollTo({ left, behavior: reduce ? "auto" : "smooth" });
  }, [activeId]);

  if (items.length === 0) return null;

  const handleClick = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    event.preventDefault();
    setActiveId(id);
    scrollToSection(id);
  };

  return (
    <nav
      className="sf-tabs-bar sf-tabs"
      aria-label="بخش‌های صفحه باشگاه"
      data-hidden={hidden ? "true" : "false"}
      onFocus={() => setHidden(false)}
    >
      <div className="container sf-tabs-inner" ref={listRef} aria-label="پیمایش بخش‌ها">
        {items.map((item) => (
          <a
            key={item.id}
            data-tab={item.id}
            href={`#${item.id}`}
            aria-current={activeId === item.id ? "location" : undefined}
            className={`sf-tab${activeId === item.id ? " is-active" : ""}`}
            onClick={(event) => handleClick(event, item.id)}
          >
            {item.label}
          </a>
        ))}
      </div>
    </nav>
  );
}

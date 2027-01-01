"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";
import { getMoreMenuSections, isActive } from "./nav-config";

type MoreMenuProps = {
  isSignedIn: boolean;
  currentRole?: string | null;
  place: "desktop" | "mobile";
};

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function MoreMenu({ isSignedIn, currentRole, place }: MoreMenuProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const panelId = useId();
  const isDesktop = place === "desktop";

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const close = useCallback((restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  // در شیت موبایل اسکرول صفحه پشت آن قفل می‌شود
  useEffect(() => {
    if (!open || isDesktop) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open, isDesktop]);

  useEffect(() => {
    if (!open) return;

    const focusFirst = window.setTimeout(() => {
      const first = panelRef.current?.querySelector<HTMLElement>(FOCUSABLE);
      first?.focus();
    }, 20);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusables = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (focusables.length === 0) return;
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !panelRef.current.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target)) return;
      if (triggerRef.current?.contains(target)) return;
      setOpen(false);
    };

    document.addEventListener("keydown", handleKeyDown);
    if (isDesktop) document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      window.clearTimeout(focusFirst);
      document.removeEventListener("keydown", handleKeyDown);
      if (isDesktop) document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [open, isDesktop, close]);

  const sections = getMoreMenuSections(isSignedIn, currentRole);

  const panelBody = (
    <>
      {!isDesktop ? <span className="more-sheet-handle" aria-hidden="true" /> : null}
      <div className="more-panel-head">
        <span className="more-panel-title">منوی بیشتر</span>
        <button
          type="button"
          className="more-panel-close"
          aria-label="بستن منو"
          onClick={() => close()}
        >
          <Icon name="close" size={18} />
        </button>
      </div>
      <div className="more-panel-scroll">
        {sections.map((section) => (
          <section key={section.id} className="more-section" aria-label={section.title}>
            <h3 className="more-section-title">{section.title}</h3>
            <ul className="more-list">
              {section.items.map((item) => {
                const active = isActive(pathname, item);
                return (
                  <li key={`${section.id}-${item.href}`}>
                    <Link
                      href={item.href}
                      className="more-link"
                      aria-current={active ? "page" : undefined}
                      onClick={() => close(false)}
                    >
                      <span className="more-link-icon" aria-hidden="true">
                        <Icon name={item.icon} size={18} />
                      </span>
                      <span className="more-link-label">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      {!isSignedIn ? (
        <Link href="/login" className="more-login-cta" onClick={() => close(false)}>
          ورود / ثبت‌نام
        </Link>
      ) : null}
    </>
  );

  return (
    <div className={`more-menu-root more-menu-root--${place}`}>
      <button
        ref={triggerRef}
        type="button"
        className={isDesktop ? "top-bar-more-trigger" : "top-bar-more-mobile"}
        aria-label={isDesktop ? "منوی بیشتر" : "بیشتر"}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        {!isDesktop ? <Icon name="menu" size={18} /> : null}
        <span>بیشتر</span>
        {isDesktop ? (
          <svg
            className={`top-bar-more-chevron${open ? " is-open" : ""}`}
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        ) : null}
      </button>

      {open && isDesktop ? (
        <div id={panelId} ref={panelRef} className="more-popover" role="dialog" aria-label="منوی بیشتر">
          {panelBody}
        </div>
      ) : null}

      {open && !isDesktop && mounted
        ? createPortal(
            <div className="more-sheet-layer">
              <div
                className="more-sheet-scrim"
                aria-hidden="true"
                onClick={() => close()}
              />
              <div
                id={panelId}
                ref={panelRef}
                className="more-sheet"
                role="dialog"
                aria-modal="true"
                aria-label="منوی بیشتر"
              >
                {panelBody}
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

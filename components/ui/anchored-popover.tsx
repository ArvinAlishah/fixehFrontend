"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import "./anchored-popover.css";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const EXIT_MS = 140;

type AnchoredPopoverProps = {
  id: string;
  open: boolean;
  onClose: () => void;
  anchorRef: RefObject<HTMLElement | null>;
  label: string;
  className?: string;
  children: ReactNode;
};

export function AnchoredPopover({ id, open, onClose, anchorRef, label, className, children }: AnchoredPopoverProps) {
  const pathname = usePathname();
  const panelRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(false);
  const lastPath = useRef(pathname);

  useEffect(() => {
    if (open) {
      setMounted(true);
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    }
    setVisible(false);
    const timer = window.setTimeout(() => setMounted(false), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    if (open) onClose();
  }, [pathname, open, onClose]);

  useEffect(() => {
    if (!open || !mounted) return;
    const raf = requestAnimationFrame(() => panelRef.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(raf);
  }, [open, mounted]);

  useEffect(() => {
    if (!mounted) return;
    const update = () => {
      const anchor = anchorRef.current;
      const panel = panelRef.current;
      if (!anchor || !panel) return;
      if (window.innerWidth < 640) {
        panel.style.removeProperty("--ap-top");
        panel.style.removeProperty("--ap-left");
        panel.style.removeProperty("--ap-origin");
        return;
      }
      const rect = anchor.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      const width = panelRect.width || 352;
      const height = panelRect.height || 320;
      const gap = 8;
      const viewportW = window.innerWidth;
      const viewportH = window.innerHeight;
      const maxLeft = Math.max(gap, viewportW - width - gap);
      const centered = rect.left + rect.width / 2 - width / 2;
      const left = Math.min(Math.max(gap, centered), maxLeft);
      let top = rect.bottom + gap;
      if (top + height > viewportH - gap && rect.top - gap - height > gap) {
        top = rect.top - gap - height;
      }
      const originX = Math.min(Math.max(0, rect.left + rect.width / 2 - left), width);
      panel.style.setProperty("--ap-top", `${Math.round(top)}px`);
      panel.style.setProperty("--ap-left", `${Math.round(left)}px`);
      panel.style.setProperty("--ap-origin", `${Math.round(originX)}px 0px`);
    };
    update();
    const raf = requestAnimationFrame(update);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [mounted, open, anchorRef]);

  useEffect(() => {
    if (!open) return;
    const handlePointer = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (panelRef.current?.contains(target)) return;
      if (anchorRef.current?.contains(target)) return;
      onClose();
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        anchorRef.current?.focus({ preventScroll: true });
        return;
      }
      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (element) => element.getClientRects().length > 0,
      );
      if (focusables.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("pointerdown", handlePointer);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handlePointer);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open, onClose, anchorRef]);

  if (!mounted || typeof document === "undefined") return null;
  const state = visible ? "open" : "closed";

  return createPortal(
    <>
      <div
        className="ap-backdrop"
        data-state={state}
        aria-hidden="true"
        onPointerDown={(event) => {
          event.preventDefault();
          onClose();
        }}
      />
      <div
        ref={panelRef}
        id={id}
        role="dialog"
        aria-modal="false"
        aria-label={label}
        tabIndex={-1}
        className={`anchored-popover${className ? ` ${className}` : ""}`}
        data-state={state}
      >
        {children}
      </div>
    </>,
    document.body,
  );
}

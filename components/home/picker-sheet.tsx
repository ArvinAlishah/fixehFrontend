"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

// الگوی لایه‌بندی و جای‌گذاری دقیقاً از jalali-date-picker کپی شده است تا هر سه انتخابگر یک‌شکل باشند.
const COMPACT_QUERY = "(max-width: 767px)";
const POPOVER_MAX_WIDTH = 336;
const POPOVER_GAP = 8;
const POPOVER_MARGIN = 12;
const POPOVER_FALLBACK_HEIGHT = 360;

type PopoverPosition = {
  top: number;
  left: number;
  width: number;
  placement: "top" | "bottom";
};

function computePopoverPosition(trigger: HTMLElement, panel?: HTMLElement | null): PopoverPosition {
  const rect = trigger.getBoundingClientRect();
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const width = Math.max(180, Math.min(POPOVER_MAX_WIDTH, viewportWidth - POPOVER_MARGIN * 2));
  const height = Math.max(220, panel?.offsetHeight ?? POPOVER_FALLBACK_HEIGHT);
  const direction = window.getComputedStyle(trigger).direction;
  const idealLeft = direction === "rtl" ? rect.right - width : rect.left;
  const left = Math.min(
    Math.max(POPOVER_MARGIN, idealLeft),
    Math.max(POPOVER_MARGIN, viewportWidth - width - POPOVER_MARGIN),
  );
  const spaceBelow = viewportHeight - rect.bottom - POPOVER_GAP - POPOVER_MARGIN;
  const spaceAbove = rect.top - POPOVER_GAP - POPOVER_MARGIN;
  const placement: PopoverPosition["placement"] =
    spaceBelow >= height || spaceBelow >= spaceAbove ? "bottom" : "top";
  const rawTop = placement === "bottom" ? rect.bottom + POPOVER_GAP : rect.top - height - POPOVER_GAP;
  const maxTop = Math.max(POPOVER_MARGIN, viewportHeight - height - POPOVER_MARGIN);
  return {
    top: Math.min(Math.max(POPOVER_MARGIN, rawTop), maxTop),
    left,
    width,
    placement,
  };
}

type PickerSheetProps = {
  id: string;
  title: string;
  open: boolean;
  onClose: () => void;
  triggerRef: RefObject<HTMLElement | null>;
  isMobile: boolean;
  children: ReactNode;
};

export function PickerSheet({ id, title, open, onClose, triggerRef, isMobile, children }: PickerSheetProps) {
  const [mounted, setMounted] = useState(false);
  const [position, setPosition] = useState<PopoverPosition | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const updatePopoverPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const next = computePopoverPosition(trigger, panelRef.current);
    setPosition((previous) =>
      previous &&
      previous.top === next.top &&
      previous.left === next.left &&
      previous.width === next.width &&
      previous.placement === next.placement
        ? previous
        : next,
    );
  }, [triggerRef]);

  // در شیت موبایل اسکرول پشت صحنه قفل می‌شود و بدون پرش افقی برگردانده می‌شود.
  useEffect(() => {
    if (!open || !isMobile) return;
    const previousBody = document.body.style.overflow;
    const previousHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousBody;
      document.documentElement.style.overflow = previousHtml;
    };
  }, [open, isMobile]);

  // پاپ‌اور دسکتاپ با getBoundingClientRect روی fixed قرار می‌گیرد و با اسکرول/تغییر اندازه به‌روز می‌ماند.
  useEffect(() => {
    if (!open || isMobile) return;
    updatePopoverPosition();
    const frame = window.requestAnimationFrame(updatePopoverPosition);
    window.addEventListener("resize", updatePopoverPosition);
    window.addEventListener("scroll", updatePopoverPosition, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", updatePopoverPosition);
      window.removeEventListener("scroll", updatePopoverPosition, true);
    };
  }, [open, isMobile, updatePopoverPosition]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        triggerRef.current?.focus();
        return;
      }
      if (event.key !== "Tab" || !isMobile || !panelRef.current) return;
      const focusables = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled)"),
      ).filter((element) => element.offsetParent !== null);
      if (focusables.length === 0) return;
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      if (event.shiftKey && (document.activeElement === first || !panelRef.current.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, isMobile, onClose, triggerRef]);

  useEffect(() => {
    if (!open || isMobile) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (panelRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      onClose();
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open, isMobile, onClose, triggerRef]);

  if (!open || !mounted || typeof document === "undefined") return null;

  return createPortal(
    isMobile ? (
      <div className="fx-picker-sheet-layer">
        <div className="fx-picker-sheet-scrim" aria-hidden="true" onClick={onClose} />
        <div
          id={id}
          ref={panelRef}
          className="fx-picker-sheet"
          role="dialog"
          aria-modal="true"
          aria-label={title}
          tabIndex={-1}
        >
          <span className="fx-picker-sheet-handle" aria-hidden="true" />
          <div className="fx-picker-sheet-top">
            <span className="fx-picker-sheet-title">{title}</span>
            <button type="button" className="fx-picker-sheet-close" aria-label="بستن" onClick={onClose}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          <div className="fx-picker-sheet-body">{children}</div>
        </div>
      </div>
    ) : (
      <div
        id={id}
        ref={panelRef}
        className={`fx-picker-popover${position?.placement === "top" ? " is-above" : ""}`}
        role="dialog"
        aria-label={title}
        tabIndex={-1}
        style={
          position
            ? {
                top: position.top,
                left: position.left,
                width: position.width,
                maxHeight: `calc(100dvh - ${POPOVER_MARGIN * 2}px)`,
              }
            : { visibility: "hidden" }
        }
      >
        <p className="fx-picker-sheet-title">{title}</p>
        {children}
      </div>
    ),
    document.body,
  );
}
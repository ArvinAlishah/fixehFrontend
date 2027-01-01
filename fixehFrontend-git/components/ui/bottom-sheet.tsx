"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { XIcon as CloseIcon } from "@/components/home/fixeh-home-icons";

type BottomSheetProps = {
  open: boolean;
  onClose: () => void;
  title?: string;
  titleId?: string;
  ariaLabel?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  bodyClassName?: string;
};

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const SWIPE_CLOSE_DISTANCE = 96;
const SWIPE_CLOSE_VELOCITY = 0.45;

type DragState = {
  active: boolean;
  startY: number;
  startedAt: number;
  pointerId: number;
};

export function BottomSheet({
  open,
  onClose,
  title,
  titleId,
  ariaLabel,
  children,
  footer,
  className,
  bodyClassName,
}: BottomSheetProps) {
  const [mounted, setMounted] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const onCloseRef = useRef(onClose);
  const autoTitleId = useId();
  const resolvedTitleId = titleId ?? `fxh-bs-title-${autoTitleId}`;

  onCloseRef.current = onClose;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) {
      setDragY(0);
      setDragging(false);
      dragRef.current = null;
      return;
    }

    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    document.body.classList.add("fx-sheet-open");

    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const target =
        panel.querySelector<HTMLElement>("[data-sheet-autofocus]") ?? panel;
      target.focus({ preventScroll: true });
    }, 30);

    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
      document.body.classList.remove("fx-sheet-open");
      if (previousFocus && document.contains(previousFocus)) {
        window.setTimeout(() => {
          if (document.contains(previousFocus)) {
            previousFocus.focus({ preventScroll: true });
          }
        }, 0);
      }
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (element) => element.offsetParent !== null,
      );
      if (focusables.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || active === panel || !panel.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [open]);

  const handleDragStart = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    dragRef.current = {
      active: true,
      startY: event.clientY,
      startedAt: performance.now(),
      pointerId: event.pointerId,
    };
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  }, []);

  const handleDragMove = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag?.active || drag.pointerId !== event.pointerId) return;
    setDragY(Math.max(0, event.clientY - drag.startY));
  }, []);

  const handleDragEnd = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag?.active || drag.pointerId !== event.pointerId) return;
    drag.active = false;
    dragRef.current = null;
    setDragging(false);
    const delta = Math.max(0, event.clientY - drag.startY);
    const elapsed = Math.max(1, performance.now() - drag.startedAt);
    const velocity = delta / elapsed;
    setDragY(0);
    if (delta > SWIPE_CLOSE_DISTANCE || (velocity > SWIPE_CLOSE_VELOCITY && delta > 24)) {
      onCloseRef.current();
    }
  }, []);

  if (!open || !mounted) return null;

  const panelStyle: CSSProperties | undefined =
    dragging || dragY > 0
      ? {
          transform: `translateY(${dragY}px)`,
          transition: dragging ? "none" : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
        }
      : undefined;

  return createPortal(
    <div className="fxh-portal fxh-bs-layer" dir="rtl">
      <div className="fxh-bs-scrim" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        className={`fxh-bs-panel${dragging ? " is-dragging" : ""}${className ? ` ${className}` : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? resolvedTitleId : undefined}
        aria-label={!title ? (ariaLabel ?? "منو") : undefined}
        tabIndex={-1}
        style={panelStyle}
      >
        <div
          className="fxh-bs-grab"
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
        >
          <span className="fxh-bs-handle" aria-hidden="true" />
        </div>
        <div className="fxh-bs-head">
          {title ? (
            <h2 id={resolvedTitleId} className="fxh-bs-title">
              {title}
            </h2>
          ) : (
            <span className="fxh-bs-title-spacer" aria-hidden="true" />
          )}
          <button
            type="button"
            className="fxh-bs-close"
            aria-label="بستن"
            onClick={onClose}
          >
            <CloseIcon size={20} />
          </button>
        </div>
        <div className={`fxh-bs-body${bodyClassName ? ` ${bodyClassName}` : ""}`}>{children}</div>
        {footer ? <div className="fxh-bs-foot">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

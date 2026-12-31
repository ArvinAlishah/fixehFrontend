"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import {
  JALALI_WEEKDAYS_SHORT,
  addDaysToDateKey,
  dateKeyToJalali,
  dateKeyWeekday,
  formatJalaliDate,
  formatJalaliMonth,
  jalaliMonthLength,
  jalaliToDateKey,
  localDateKey,
  parseDateKey,
  toPersianDigits,
  type JalaliDate,
} from "@/lib/jalali";

type JalaliDatePickerProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  clearable?: boolean;
  disablePast?: boolean;
  label?: string;
  leadingIcon?: ReactNode;
  variant?: "default" | "field";
};

type JalaliDateTimePickerProps = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  clearable?: boolean;
  disablePast?: boolean;
};

const COMPACT_QUERY = "(max-width: 767px)";
const FALLBACK_JALALI: JalaliDate = { jy: 1404, jm: 1, jd: 1 };
const POPOVER_MAX_WIDTH = 336;
const POPOVER_GAP = 8;
const POPOVER_MARGIN = 12;
const POPOVER_FALLBACK_HEIGHT = 420;

type PopoverPosition = {
  top: number;
  left: number;
  width: number;
  placement: "top" | "bottom";
};

function computePopoverPosition(trigger: HTMLElement, calendar?: HTMLElement | null): PopoverPosition {
  const rect = trigger.getBoundingClientRect();
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const width = Math.max(180, Math.min(POPOVER_MAX_WIDTH, viewportWidth - POPOVER_MARGIN * 2));
  const height = Math.max(220, calendar?.offsetHeight ?? POPOVER_FALLBACK_HEIGHT);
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

function normalizeKey(value?: string): string | undefined {
  if (!value) return undefined;
  const trimmed = value.slice(0, 10);
  return parseDateKey(trimmed) ? trimmed : undefined;
}

function jalaliOf(dateKey: string): JalaliDate {
  return dateKeyToJalali(dateKey) ?? FALLBACK_JALALI;
}

function safeJalaliToDateKey(jy: number, jm: number, jd: number): string | null {
  try {
    return jalaliToDateKey(jy, jm, jd);
  } catch {
    return null;
  }
}

function shiftJalaliMonth(jy: number, jm: number, delta: number): { jy: number; jm: number } {
  const total = jy * 12 + (jm - 1) + delta;
  return { jy: Math.floor(total / 12), jm: (((total % 12) + 12) % 12) + 1 };
}

function subscribeCompact(onChange: () => void) {
  const query = window.matchMedia(COMPACT_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useIsCompact(): boolean {
  return useSyncExternalStore(
    subscribeCompact,
    () => window.matchMedia(COMPACT_QUERY).matches,
    () => false,
  );
}

export function JalaliDatePicker({
  id,
  value,
  onChange,
  min,
  max,
  placeholder = "انتخاب تاریخ",
  disabled = false,
  className = "",
  clearable = false,
  disablePast = false,
  label,
  leadingIcon,
  variant = "default",
}: JalaliDatePickerProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [position, setPosition] = useState<PopoverPosition | null>(null);
  const isCompact = useIsCompact();

  const todayKey = localDateKey();
  const explicitMin = normalizeKey(min);
  const autoMin = disablePast ? todayKey : undefined;
  const minKey = explicitMin && autoMin ? (explicitMin > autoMin ? explicitMin : autoMin) : explicitMin ?? autoMin;
  const maxKey = normalizeKey(max);
  const selectedKey = normalizeKey(value);

  const isEnabled = useCallback(
    (dateKey: string) => (!minKey || dateKey >= minKey) && (!maxKey || dateKey <= maxKey),
    [minKey, maxKey],
  );

  const firstEnabledInMonth = useCallback(
    (jy: number, jm: number, preferredDay?: number): string | null => {
      const length = jalaliMonthLength(jy, jm);
      if (length <= 0) return null;
      if (preferredDay) {
        const clampedDay = Math.min(Math.max(1, preferredDay), length);
        const preferred = safeJalaliToDateKey(jy, jm, clampedDay);
        if (preferred && isEnabled(preferred)) return preferred;
      }
      for (let day = 1; day <= length; day += 1) {
        const key = safeJalaliToDateKey(jy, jm, day);
        if (key && isEnabled(key)) return key;
      }
      return null;
    },
    [isEnabled],
  );

  const lastEnabledInMonth = useCallback(
    (jy: number, jm: number): string | null => {
      const length = jalaliMonthLength(jy, jm);
      for (let day = length; day >= 1; day -= 1) {
        const key = safeJalaliToDateKey(jy, jm, day);
        if (key && isEnabled(key)) return key;
      }
      return null;
    },
    [isEnabled],
  );

  const clampToEnabled = useCallback(
    (dateKey: string): string | null => {
      if (isEnabled(dateKey)) return dateKey;
      if (minKey && dateKey < minKey && isEnabled(minKey)) return minKey;
      if (maxKey && dateKey > maxKey && isEnabled(maxKey)) return maxKey;
      return null;
    },
    [isEnabled, minKey, maxKey],
  );

  const initialKey = selectedKey ?? todayKey;
  const [view, setView] = useState(() => {
    const initial = jalaliOf(initialKey);
    return { jy: initial.jy, jm: initial.jm };
  });
  const [focusedKey, setFocusedKey] = useState<string | null>(() => selectedKey ?? null);
  const [focusTick, setFocusTick] = useState(0);
  const focusPendingRef = useRef(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const calendarRef = useRef<HTMLDivElement>(null);
  const dayRefs = useRef(new Map<string, HTMLButtonElement>());

  useEffect(() => {
    setMounted(true);
  }, []);

  const requestGridFocus = useCallback(() => {
    focusPendingRef.current = true;
    setFocusTick((tick) => tick + 1);
  }, []);

  const close = useCallback((restoreFocus = true) => {
    setOpen(false);
    setPosition(null);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  const updatePopoverPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const next = computePopoverPosition(trigger, calendarRef.current);
    setPosition((previous) =>
      previous &&
      previous.top === next.top &&
      previous.left === next.left &&
      previous.width === next.width &&
      previous.placement === next.placement
        ? previous
        : next,
    );
  }, []);

  const openPicker = () => {
    if (disabled) return;
    const anchor = selectedKey ?? todayKey;
    const focusBase = selectedKey && isEnabled(selectedKey) ? selectedKey : todayKey;
    const baseKey = clampToEnabled(focusBase) ?? anchor;
    const baseJalali = jalaliOf(baseKey);
    const gridStart = firstEnabledInMonth(baseJalali.jy, baseJalali.jm, baseJalali.jd);
    setView({ jy: baseJalali.jy, jm: baseJalali.jm });
    setFocusedKey(gridStart ?? (selectedKey && isEnabled(selectedKey) ? selectedKey : null));
    if (!isCompact) {
      const trigger = triggerRef.current;
      setPosition(trigger ? computePopoverPosition(trigger) : null);
    }
    setOpen(true);
    requestGridFocus();
  };

  // در شیت موبایل اسکرول صفحه‌ی پشت قفل می‌شود
  useEffect(() => {
    if (!open || !isCompact) return;
    const previousBody = document.body.style.overflow;
    const previousHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousBody;
      document.documentElement.style.overflow = previousHtml;
    };
  }, [open, isCompact]);

  // پاپ‌اور دسکتاپ با getBoundingClientRect روی fixed قرار می‌گیرد و با اسکرول/تغییر اندازه به‌روز می‌شود
  useEffect(() => {
    if (!open || isCompact) return;
    updatePopoverPosition();
    const frame = window.requestAnimationFrame(updatePopoverPosition);
    window.addEventListener("resize", updatePopoverPosition);
    window.addEventListener("scroll", updatePopoverPosition, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", updatePopoverPosition);
      window.removeEventListener("scroll", updatePopoverPosition, true);
    };
  }, [open, isCompact, updatePopoverPosition]);

  // فوکوس برنامه‌ای فقط زمانی که باز شدن/ناوبری با کیبورد درخواست شده
  useEffect(() => {
    if (!open || !focusPendingRef.current) return;
    focusPendingRef.current = false;
    const frame = window.requestAnimationFrame(() => {
      const target = focusedKey ? dayRefs.current.get(focusedKey) : undefined;
      if (target && !target.disabled) target.focus();
      else calendarRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, focusedKey, focusTick, view.jy, view.jm]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, close]);

  useEffect(() => {
    if (!open || isCompact) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (rootRef.current?.contains(target) || calendarRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open, isCompact]);

  useEffect(() => {
    if (!open || !isCompact) return;
    const handleTab = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || !calendarRef.current) return;
      const focusables = Array.from(
        calendarRef.current.querySelectorAll<HTMLElement>("button:not(:disabled)"),
      ).filter((element) => element.tabIndex >= 0);
      if (focusables.length === 0) return;
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !calendarRef.current.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleTab);
    return () => document.removeEventListener("keydown", handleTab);
  }, [open, isCompact]);

  const grid = useMemo(() => {
    const monthStartKey = safeJalaliToDateKey(view.jy, view.jm, 1);
    const offset = monthStartKey ? dateKeyWeekday(monthStartKey) : 0;
    const days = Array.from({ length: 42 }, (_, index) => {
      const dateKey = monthStartKey ? addDaysToDateKey(monthStartKey, index - offset) : "";
      const parts = dateKey ? dateKeyToJalali(dateKey) : null;
      return {
        dateKey,
        day: parts?.jd ?? 0,
        inMonth: parts?.jy === view.jy && parts?.jm === view.jm,
        selected: Boolean(dateKey) && dateKey === selectedKey,
        enabled: Boolean(dateKey) && isEnabled(dateKey),
        isToday: Boolean(dateKey) && dateKey === todayKey,
      };
    });
    return { monthStartKey, days, title: formatJalaliMonth(view.jy, view.jm) };
  }, [view, selectedKey, isEnabled, todayKey]);

  const valueLabel = selectedKey ? formatJalaliDate(selectedKey) : "";

  function selectDate(dateKey: string) {
    if (!dateKey || !isEnabled(dateKey)) return;
    onChange(dateKey);
    close();
  }

  function changeMonthByButton(delta: number) {
    const next = shiftJalaliMonth(view.jy, view.jm, delta);
    const preferredDay = focusedKey ? jalaliOf(focusedKey).jd : undefined;
    setView(next);
    setFocusedKey(firstEnabledInMonth(next.jy, next.jm, preferredDay));
  }

  function stepMonthByKeyboard(months: number) {
    const anchorKey = focusedKey ?? grid.monthStartKey;
    const preferredDay = anchorKey ? jalaliOf(anchorKey).jd : 1;
    const next = shiftJalaliMonth(view.jy, view.jm, months);
    setView(next);
    setFocusedKey(firstEnabledInMonth(next.jy, next.jm, preferredDay));
    requestGridFocus();
  }

  function moveFocusDays(delta: number) {
    const base = focusedKey ?? grid.monthStartKey;
    if (!base) return;
    let probe = addDaysToDateKey(base, delta);
    const direction = delta > 0 ? 1 : -1;
    let attempts = 0;
    while (!isEnabled(probe) && attempts < 14) {
      probe = addDaysToDateKey(probe, direction);
      attempts += 1;
    }
    if (!isEnabled(probe)) return;
    const nextJalali = jalaliOf(probe);
    setFocusedKey(probe);
    if (nextJalali.jy !== view.jy || nextJalali.jm !== view.jm) {
      setView({ jy: nextJalali.jy, jm: nextJalali.jm });
    }
    requestGridFocus();
  }

  function handleCalendarKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    const isDayButton = target.dataset?.jalaliDay === "true";
    if (!isDayButton && target !== calendarRef.current) return;

    switch (event.key) {
      case "ArrowRight":
        event.preventDefault();
        moveFocusDays(-1);
        break;
      case "ArrowLeft":
        event.preventDefault();
        moveFocusDays(1);
        break;
      case "ArrowUp":
        event.preventDefault();
        moveFocusDays(-7);
        break;
      case "ArrowDown":
        event.preventDefault();
        moveFocusDays(7);
        break;
      case "PageUp":
        event.preventDefault();
        stepMonthByKeyboard(event.shiftKey ? -12 : -1);
        break;
      case "PageDown":
        event.preventDefault();
        stepMonthByKeyboard(event.shiftKey ? 12 : 1);
        break;
      case "Home": {
        event.preventDefault();
        const first = firstEnabledInMonth(view.jy, view.jm);
        if (first) {
          setFocusedKey(first);
          requestGridFocus();
        }
        break;
      }
      case "End": {
        event.preventDefault();
        const last = lastEnabledInMonth(view.jy, view.jm);
        if (last) {
          setFocusedKey(last);
          requestGridFocus();
        }
        break;
      }
      default:
        break;
    }
  }

  const calendarContent = (
    <>
      {isCompact ? <span className="jalali-sheet-handle" aria-hidden="true" /> : null}
      {isCompact ? (
        <div className="jalali-sheet-top">
          <span className="jalali-sheet-title">انتخاب تاریخ</span>
          <button
            type="button"
            className="jalali-sheet-close"
            aria-label="بستن تقویم"
            onClick={() => close()}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      ) : null}
      <div className="jalali-calendar-head">
        <button
          type="button"
          className="jalali-month-nav"
          aria-label="ماه قبل"
          dir="ltr"
          onClick={() => changeMonthByButton(-1)}
        >
          ›
        </button>
        <strong className="jalali-calendar-title" aria-live="polite">
          {grid.title}
        </strong>
        <button
          type="button"
          className="jalali-month-nav"
          aria-label="ماه بعد"
          dir="ltr"
          onClick={() => changeMonthByButton(1)}
        >
          ‹
        </button>
      </div>
      <div className="jalali-calendar-grid jalali-calendar-weekdays" aria-hidden="true">
        {JALALI_WEEKDAYS_SHORT.map((weekday, index) => (
          <span key={`${weekday}-${index}`}>{weekday}</span>
        ))}
      </div>
      <div className="jalali-calendar-grid" role="group" aria-label={grid.title}>
        {grid.days.map((day) => (
          <button
            key={day.dateKey || `empty-${day.day}`}
            type="button"
            ref={(element) => {
              if (!day.dateKey) return;
              if (element) dayRefs.current.set(day.dateKey, element);
              else dayRefs.current.delete(day.dateKey);
            }}
            className={[
              "jalali-calendar-day",
              !day.inMonth ? "is-outside" : "",
              day.selected ? "is-selected" : "",
              day.isToday ? "is-today" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            data-jalali-day="true"
            data-date={day.dateKey}
            disabled={!day.enabled}
            aria-disabled={!day.enabled || undefined}
            tabIndex={day.dateKey === focusedKey ? 0 : -1}
            aria-pressed={day.selected}
            aria-current={day.isToday ? "date" : undefined}
            aria-label={day.dateKey ? formatJalaliDate(day.dateKey, { withWeekday: true }) : ""}
            onClick={() => selectDate(day.dateKey)}
          >
            {toPersianDigits(day.day)}
          </button>
        ))}
      </div>
      <div className="jalali-calendar-foot">
        {clearable ? (
          <button
            type="button"
            className="jalali-foot-btn"
            onClick={() => {
              onChange("");
              close();
            }}
          >
            پاک‌کردن
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          className="jalali-foot-btn"
          disabled={!isEnabled(todayKey)}
          onClick={() => selectDate(todayKey)}
        >
          امروز
        </button>
      </div>
    </>
  );

  const isField = variant === "field";
  const calendar =
    open && mounted && typeof document !== "undefined"
      ? createPortal(
          isCompact ? (
            <div className="jalali-sheet-layer">
              <div
                className="jalali-sheet-scrim"
                aria-hidden="true"
                onClick={() => close()}
              />
              <div
                id={`${id}-calendar`}
                ref={calendarRef}
                className="jalali-calendar is-sheet"
                role="dialog"
                aria-modal="true"
                aria-label="انتخاب تاریخ شمسی"
                tabIndex={-1}
                onKeyDown={handleCalendarKeyDown}
              >
                {calendarContent}
              </div>
            </div>
          ) : (
            <div
              id={`${id}-calendar`}
              ref={calendarRef}
              className={`jalali-calendar${position?.placement === "top" ? " is-above" : ""}`}
              role="dialog"
              aria-label="انتخاب تاریخ شمسی"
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
              onKeyDown={handleCalendarKeyDown}
            >
              {calendarContent}
            </div>
          ),
          document.body,
        )
      : null;

  return (
    <div className={`jalali-picker ${className}`} ref={rootRef}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`jalali-picker-trigger${isField ? " is-field" : ""}${open ? " is-open" : ""}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? `${id}-calendar` : undefined}
        aria-label={
          isField
            ? undefined
            : valueLabel
              ? `تاریخ انتخاب‌شده: ${valueLabel}`
              : placeholder
        }
        disabled={disabled}
        onClick={() => {
          if (open) close(false);
          else openPicker();
        }}
      >
        {isField ? (
          <>
            {leadingIcon ? (
              <span className="jalali-field-icon" aria-hidden="true">
                {leadingIcon}
              </span>
            ) : null}
            <span className="jalali-field-text">
              {label ? <span className="jalali-field-label">{label}</span> : null}
              <span className={valueLabel ? "jalali-picker-value" : "jalali-picker-placeholder"}>
                {valueLabel || placeholder}
              </span>
            </span>
          </>
        ) : (
          <>
            <span className={valueLabel ? "jalali-picker-value" : "jalali-picker-placeholder"}>
              {valueLabel || placeholder}
            </span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3.5" y="5" width="17" height="16" rx="2.5" />
              <path d="M8 3v4M16 3v4M4 10h16" />
            </svg>
          </>
        )}
      </button>

      {calendar}
    </div>
  );
}

export function JalaliDateTimePicker({
  id,
  value,
  onChange,
  min,
  max,
  disabled = false,
  clearable = false,
  disablePast = false,
}: JalaliDateTimePickerProps) {
  const [datePart = "", timePart = "09:00"] = value.split("T");
  const validTime = /^\d{2}:\d{2}$/.test(timePart) ? timePart : "09:00";

  return (
    <div className="jalali-datetime-picker">
      <JalaliDatePicker
        id={`${id}-date`}
        value={datePart}
        min={min?.slice(0, 10)}
        max={max?.slice(0, 10)}
        disabled={disabled}
        clearable={clearable}
        disablePast={disablePast}
        onChange={(nextDate) => onChange(nextDate ? `${nextDate}T${validTime}` : "")}
      />
      <label className="jalali-time-field" htmlFor={`${id}-time`}>
        <span>ساعت</span>
        <input
          id={`${id}-time`}
          type="time"
          dir="ltr"
          value={validTime}
          disabled={disabled || !datePart}
          onChange={(event) => onChange(datePart ? `${datePart}T${event.target.value}` : "")}
        />
      </label>
    </div>
  );
}

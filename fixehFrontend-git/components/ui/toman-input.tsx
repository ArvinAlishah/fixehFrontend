"use client";

import { useLayoutEffect, useRef } from "react";

type TomanInputProps = {
  id: string;
  value: string;
  onChange: (digits: string) => void;
  placeholder?: string;
  disabled?: boolean;
  min?: number;
  max?: number;
  className?: string;
};

function normalizeDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[^0-9]/g, "");
}

function formatDigits(value: string): string {
  if (!value) return "";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "";
  return new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 0 }).format(amount);
}

function positionAfterDigits(formatted: string, digitCount: number): number {
  if (digitCount <= 0) return 0;
  let seen = 0;
  for (let index = 0; index < formatted.length; index += 1) {
    if (/[۰-۹]/.test(formatted[index])) {
      seen += 1;
      if (seen >= digitCount) return index + 1;
    }
  }
  return formatted.length;
}

/** A consistent Persian money field. The parent receives an unformatted integer string. */
export function TomanInput({
  id,
  value,
  onChange,
  placeholder = "مثلاً ۲٬۵۰۰٬۰۰۰",
  disabled = false,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  className = "",
}: TomanInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingCaretRef = useRef<number | null>(null);
  const formattedValue = formatDigits(normalizeDigits(value));

  useLayoutEffect(() => {
    const digitCount = pendingCaretRef.current;
    const input = inputRef.current;
    if (digitCount === null || !input) return;
    const position = positionAfterDigits(input.value, digitCount);
    input.setSelectionRange(position, position);
    pendingCaretRef.current = null;
  }, [formattedValue]);

  return (
    <div className={`toman-input ${className}`.trim()}>
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        dir="rtl"
        value={formattedValue}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(event) => {
          const input = event.currentTarget;
          const rawCaret = input.selectionStart ?? input.value.length;
          const digitCountBeforeCaret = normalizeDigits(input.value.slice(0, rawCaret)).length;
          const digits = normalizeDigits(input.value);
          if (!digits) {
            pendingCaretRef.current = 0;
            onChange("");
            return;
          }
          const amount = Math.min(max, Math.max(min, Number(digits)));
          const nextValue = String(amount);
          pendingCaretRef.current = Math.min(digitCountBeforeCaret, nextValue.length);
          onChange(nextValue);
        }}
        aria-describedby={`${id}-currency`}
      />
      <span id={`${id}-currency`} className="toman-input-unit">تومان</span>
    </div>
  );
}

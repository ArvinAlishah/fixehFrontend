"use client";

import { useId, useRef, useState, type DragEvent } from "react";
import { Notice } from "@/components/notice";
import { errorMessage, readApiError } from "@/lib/errors";
import { resolveMediaUrl } from "@/lib/format";

const MAX_ICON_BYTES = 512 * 1024;
const ACCEPT = ".svg,.png,.webp,image/svg+xml,image/png,image/webp";
const ALLOWED_EXTENSIONS = new Set(["svg", "png", "webp"]);

type IconUploaderProps = {
  value: string | null | undefined;
  onChange: (url: string | null) => void;
  label?: string;
  hint?: string;
  disabled?: boolean;
  id?: string;
};

function validateFile(file: File): string | null {
  const extension = file.name.toLowerCase().split(".").pop() ?? "";
  const type = file.type.toLowerCase();
  const mimeOk = type === "image/svg+xml" || type === "image/png" || type === "image/webp" || type === "";
  if (!ALLOWED_EXTENSIONS.has(extension) || !mimeOk) return "فقط فایل‌های SVG، PNG یا WebP مجاز است.";
  if (file.size === 0) return "فایل انتخاب‌شده خالی است.";
  if (file.size > MAX_ICON_BYTES) return "حجم آیکون نباید بیشتر از ۵۱۲ کیلوبایت باشد.";
  return null;
}

export function IconUploader({
  value,
  onChange,
  label = "آیکون",
  hint = "SVG، PNG یا WebP — حداکثر ۵۱۲ کیلوبایت",
  disabled = false,
  id,
}: IconUploaderProps) {
  const generatedId = useId();
  const inputId = id ?? `icon-upload-${generatedId}`;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const previewUrl = value ? resolveMediaUrl(value) : null;

  async function uploadFile(file: File) {
    if (disabled || busy) return;
    const validation = validateFile(file);
    if (validation) {
      setError(validation);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const body = new FormData();
      body.set("file", file);
      const response = await fetch("/api/upload/icon", { method: "POST", body });
      if (!response.ok) throw await readApiError(response);
      const data = (await response.json()) as { url?: string | null; iconUrl?: string | null };
      const nextUrl = data.iconUrl ?? data.url ?? null;
      if (!nextUrl) throw new Error("نشانی آیکون از سرور دریافت نشد.");
      onChange(nextUrl);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void uploadFile(file);
  }

  return (
    <div className="p2-icon-uploader">
      <div className="p2-field-label">
        <label htmlFor={inputId}>{label}</label>
        <span>{hint}</span>
      </div>

      {previewUrl ? (
        <div className="p2-icon-current">
          <div className="p2-icon-swatches" aria-label="پیش‌نمایش آیکون در تم تاریک و روشن">
            <span className="p2-icon-swatch" data-surface="dark" title="پیش‌نمایش پس‌زمینه تاریک">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewUrl} alt={`پیش‌نمایش ${label} در تم تاریک`} width={40} height={40} />
            </span>
            <span className="p2-icon-swatch" data-surface="light" title="پیش‌نمایش پس‌زمینه روشن">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewUrl} alt={`پیش‌نمایش ${label} در تم روشن`} width={40} height={40} />
            </span>
          </div>
          <div className="p2-icon-current-meta">
            <code dir="ltr">{value}</code>
            <div className="p2-actions">
              <button
                type="button"
                className="p2-btn p2-btn-ghost"
                onClick={() => inputRef.current?.click()}
                disabled={disabled || busy}
              >
                {busy ? "در حال بارگذاری…" : "تغییر آیکون"}
              </button>
              <button
                type="button"
                className="p2-btn p2-btn-danger"
                onClick={() => {
                  setError(null);
                  onChange(null);
                }}
                disabled={disabled || busy}
              >
                حذف
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          className="p2-icon-dropzone"
          data-dragging={dragging ? "true" : undefined}
          onDragOver={(event) => {
            event.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 16V4" />
            <path d="m7 9 5-5 5 5" />
            <path d="M20 16.5v2A2.5 2.5 0 0 1 17.5 21h-11A2.5 2.5 0 0 1 4 18.5v-2" />
          </svg>
          <p>{busy ? "در حال بارگذاری آیکون…" : "فایل آیکون را اینجا رها کنید"}</p>
          <button
            type="button"
            className="p2-btn p2-btn-ghost"
            onClick={() => inputRef.current?.click()}
            disabled={disabled || busy}
          >
            انتخاب فایل
          </button>
        </div>
      )}

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ACCEPT}
        className="p2-visually-hidden"
        disabled={disabled || busy}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void uploadFile(file);
        }}
      />

      {error ? (
        <Notice tone="error">
          {error}
        </Notice>
      ) : null}

      <details className="p2-icon-fallback">
        <summary>ورود دستی نشانی آیکون</summary>
        <input
          type="url"
          className="p2-input"
          dir="ltr"
          value={value ?? ""}
          placeholder="/uploads/icons/icon.webp"
          disabled={disabled || busy}
          onChange={(event) => {
            setError(null);
            onChange(event.target.value.trim() || null);
          }}
          aria-label={`نشانی دستی ${label}`}
        />
      </details>
    </div>
  );
}

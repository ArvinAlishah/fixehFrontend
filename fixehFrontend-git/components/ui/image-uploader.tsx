"use client";

import { useId, useRef, useState, type DragEvent } from "react";
import { readApiError } from "@/lib/errors";
import { formatCount, resolveMediaUrl } from "@/lib/format";
import "./image-uploader.css";

export type UploadKind = "avatar" | "club" | "court" | "product" | "listing" | "slide" | "tournament";

type ImageUploaderProps = {
  kind: UploadKind;
  idPrefix: string;
  label: string;
  value: string[];
  max: number;
  onChange: (urls: string[]) => void;
  /** تک‌عکس گرد برای آواتار */
  variant?: "gallery" | "avatar" | "banner";
  /** حرف اول نام برای آواتار خالی */
  fallbackInitial?: string;
};

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ["image/jpeg", "image/png", "image/webp"];
const TYPE_BY_EXTENSION: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };

function normalizedImageType(file: File): string | null {
  const rawType = file.type.toLowerCase();
  const type = rawType === "image/jpg" || rawType === "image/pjpeg" ? "image/jpeg" : rawType;
  if (ALLOWED.includes(type)) return type;
  if (type && type !== "application/octet-stream") return null;
  return TYPE_BY_EXTENSION[file.name.toLowerCase().split(".").pop() ?? ""] ?? null;
}

async function uploadOne(kind: UploadKind, file: File): Promise<string> {
  const body = new FormData();
  body.set("file", file);
  const response = await fetch(`/api/upload/${kind}`, { method: "POST", body });
  if (!response.ok) throw await readApiError(response);
  const data = (await response.json()) as { url: string };
  return data.url;
}

export function ImageUploader({ kind, idPrefix, label, value, max, onChange, variant = "gallery", fallbackInitial = "؟" }: ImageUploaderProps) {
  const inputId = useId();
  const latest = useRef(value);
  latest.current = value;

  const [pending, setPending] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [isOver, setIsOver] = useState(false);

  const single = variant === "avatar" || variant === "banner";
  const remaining = max - value.length;
  const isFull = !single && remaining <= 0;

  async function handleFiles(list: FileList | File[]) {
    const files = Array.from(list);
    const nextErrors: string[] = [];
    const accepted: File[] = [];

    for (const file of files) {
      if (!normalizedImageType(file)) nextErrors.push(`«${file.name}» عکس معتبر نیست (فقط JPG، PNG یا WebP).`);
      else if (file.size > MAX_BYTES) nextErrors.push(`«${file.name}» بیشتر از ۵ مگابایت است.`);
      else accepted.push(file);
    }

    const room = single ? 1 : Math.max(0, remaining);
    if (accepted.length > room) {
      nextErrors.push(`حداکثر ${formatCount(max)} عکس مجاز است؛ ${formatCount(accepted.length - room)} عکس نادیده گرفته شد.`);
      accepted.length = room;
    }
    setErrors(nextErrors);

    // یکی‌یکی آپلود می‌شود تا سرور تحت فشار قرار نگیرد
    for (const file of accepted) {
      setPending((count) => count + 1);
      try {
        const url = await uploadOne(kind, file);
        const next = single ? [url] : [...latest.current, url];
        latest.current = next;
        onChange(next);
      } catch (error) {
        const message = error instanceof Error ? error.message : "آپلود انجام نشد.";
        setErrors((current) => [...current, `«${file.name}»: ${message}`]);
      } finally {
        setPending((count) => count - 1);
      }
    }
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsOver(false);
    if (isFull || pending > 0) return;
    void handleFiles(event.dataTransfer.files);
  }

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const remove = (index: number) => onChange(value.filter((_, i) => i !== index));

  const picker = (
    <>
      <input
        id={inputId}
        className="uploader-input"
        type="file"
        accept={`${ALLOWED.join(",")},.jpg,.jpeg,.png,.webp`}
        multiple={!single}
        disabled={isFull || pending > 0}
        onChange={(event) => {
          if (event.target.files) void handleFiles(event.target.files);
          event.target.value = "";
        }}
      />
    </>
  );

  const errorList = errors.length > 0 ? (
    <ul className="uploader-errors" role="alert">
      {errors.map((message, index) => <li key={`${index}-${message}`}>{message}</li>)}
    </ul>
  ) : null;

  if (variant === "avatar") {
    const current = value[0] ? resolveMediaUrl(value[0]) : null;
    return (
      <div className="uploader">
        <span className="legend">{label}</span>
        <div className="uploader-avatar">
          <div className="uploader-avatar-preview">
            {current ? <img src={current} alt="" /> : fallbackInitial}
          </div>
          <div className="uploader-avatar-actions">
            {picker}
            <div className="row">
              <label htmlFor={inputId} className="btn btn-ghost" aria-disabled={pending > 0}>
                {pending > 0 ? "در حال بارگذاری…" : current ? "تغییر عکس" : "انتخاب عکس"}
              </label>
              {current ? <button type="button" className="btn btn-danger" onClick={() => onChange([])}>حذف</button> : null}
            </div>
            <span className="muted small">JPG، PNG یا WebP تا ۵ مگابایت.</span>
          </div>
        </div>
        {errorList}
      </div>
    );
  }

  if (variant === "banner") {
    const current = value[0] ? resolveMediaUrl(value[0]) : null;
    return (
      <div className="uploader">
        <span className="legend">{label}</span>
        <div className="uploader-banner-preview">
          {current ? (
            <img src={current} alt="پیش‌نمایش بنر تورنمنت" />
          ) : (
            <span>بنری انتخاب نشده است</span>
          )}
        </div>
        {picker}
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <label htmlFor={inputId} className="btn btn-ghost" aria-disabled={pending > 0}>
            {pending > 0 ? "در حال بارگذاری…" : current ? "تعویض بنر" : "انتخاب بنر از دستگاه"}
          </label>
          {current ? (
            <button type="button" className="btn btn-danger" onClick={() => onChange([])} disabled={pending > 0}>
              حذف بنر
            </button>
          ) : null}
          <span className="muted small">JPG، PNG یا WebP تا ۵ مگابایت · نسبت پیشنهادی ۱۶:۹</span>
        </div>
        {errorList}
      </div>
    );
  }

  return (
    <fieldset className="uploader" aria-describedby={`${idPrefix}-uploader-hint`}>
      <legend className="legend">{label}</legend>
      <p id={`${idPrefix}-uploader-hint`} className="muted small">
        عکس اول به‌عنوان عکس اصلی نمایش داده می‌شود ({formatCount(value.length)} از {formatCount(max)}).
        عکس‌ها تا ۵ مگابایت و در قالب JPG، PNG یا WebP پذیرفته می‌شوند.
      </p>

      {picker}
      <label
        htmlFor={inputId}
        className="uploader-drop"
        data-over={isOver}
        aria-disabled={isFull || pending > 0}
        onDragOver={(event) => { event.preventDefault(); setIsOver(true); }}
        onDragLeave={() => setIsOver(false)}
        onDrop={handleDrop}
      >
        <strong>{isFull ? "به سقف عکس‌ها رسیده‌اید" : "انتخاب عکس از دستگاه"}</strong>
        <span>{isFull ? "برای افزودن، یکی از عکس‌ها را حذف کنید" : "یا فایل‌ها را اینجا رها کنید (JPG، PNG، WebP تا ۵ مگابایت)"}</span>
      </label>
      {errorList}

      {value.length > 0 || pending > 0 ? (
        <ol className="uploader-grid">
          {value.map((url, index) => (
            <li key={url} className="uploader-tile">
              <img src={resolveMediaUrl(url) ?? ""} alt={index === 0 ? "عکس اصلی" : `عکس ${formatCount(index + 1)}`} loading="lazy" />
              {index === 0 ? <span className="badge badge-info">اصلی</span> : null}
              <div className="uploader-actions">
                <button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`جابه‌جایی عکس ${formatCount(index + 1)} به جلو`}>جلو</button>
                <button type="button" onClick={() => move(index, 1)} disabled={index === value.length - 1} aria-label={`جابه‌جایی عکس ${formatCount(index + 1)} به عقب`}>عقب</button>
                <button type="button" className="danger" onClick={() => remove(index)} aria-label={`حذف عکس ${formatCount(index + 1)}`}>حذف</button>
              </div>
            </li>
          ))}
          {Array.from({ length: pending }, (_, i) => (
            <li key={`pending-${i}`} className="uploader-tile uploader-pending" aria-live="polite">در حال بارگذاری…</li>
          ))}
        </ol>
      ) : null}
    </fieldset>
  );
}

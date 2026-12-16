"use client";

import { useState, type KeyboardEvent } from "react";
import { formatCount } from "@/lib/format";

type ImageUrlsEditorProps = {
  idPrefix: string;
  label: string;
  value: string[];
  max: number;
  onChange: (urls: string[]) => void;
};

export function ImageUrlsEditor({ idPrefix, label, value, max, onChange }: ImageUrlsEditorProps) {
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);
  const inputId = `${idPrefix}-image-url`;
  const errorId = `${idPrefix}-image-error`;

  const addImage = () => {
    const url = draft.trim();
    if (!/^https:\/\//i.test(url)) {
      setDraftError("نشانی عکس باید با https:// شروع شود؛ در سایت https عکس‌های http مسدود می‌شوند.");
      return;
    }
    if (value.includes(url)) {
      setDraftError("این عکس قبلاً اضافه شده است.");
      return;
    }
    if (value.length >= max) {
      setDraftError(`حداکثر ${formatCount(max)} عکس می‌توانید اضافه کنید.`);
      return;
    }
    onChange([...value, url]);
    setDraft("");
    setDraftError(null);
  };

  const handleDraftKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.key !== "Enter") return;
    event.preventDefault();
    addImage();
  };

  const moveImage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= value.length) return;
    const next = [...value];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const removeImage = (index: number) => {
    onChange(value.filter((_, itemIndex) => itemIndex !== index));
  };

  return (
    <fieldset className="image-editor">
      <legend className="legend">{label}</legend>
      <p className="muted small">
        عکس اول به‌عنوان عکس اصلی نمایش داده می‌شود ({formatCount(value.length)} از {formatCount(max)}).
      </p>

      <div className="field">
        <label htmlFor={inputId}>نشانی عکس (URL)</label>
        <div className="input-group">
          <input
            id={inputId}
            type="url"
            dir="ltr"
            placeholder="https://..."
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleDraftKeyDown}
            aria-invalid={draftError ? true : undefined}
            aria-describedby={draftError ? errorId : undefined}
          />
          <button type="button" className="btn btn-ghost" onClick={addImage}>
            افزودن
          </button>
        </div>
        {draftError ? (
          <p id={errorId} className="field-error" role="alert">
            {draftError}
          </p>
        ) : null}
      </div>

      {value.length > 0 ? (
        <ol className="image-grid">
          {value.map((url, index) => (
            <li key={url} className="image-tile">
              <img
                src={url}
                alt={index === 0 ? "عکس اصلی باشگاه" : `عکس ${formatCount(index + 1)}`}
                loading="lazy"
              />
              {index === 0 ? <span className="badge badge-info image-main-tag">اصلی</span> : null}
              <div className="image-tile-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => moveImage(index, -1)}
                  disabled={index === 0}
                  aria-label={`جابه‌جایی عکس ${formatCount(index + 1)} به بالا`}
                >
                  بالا
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => moveImage(index, 1)}
                  disabled={index === value.length - 1}
                  aria-label={`جابه‌جایی عکس ${formatCount(index + 1)} به پایین`}
                >
                  پایین
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => removeImage(index)}
                  aria-label={`حذف عکس ${formatCount(index + 1)}`}
                >
                  حذف
                </button>
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="muted small">هنوز عکسی اضافه نشده است.</p>
      )}
    </fieldset>
  );
}

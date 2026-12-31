"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import { errorMessage } from "@/lib/errors";
import { toPersianDigits } from "@/lib/jalali";
import "./avatar-crop-modal.css";

export type AvatarCropResult = {
  blob: Blob;
  fileName: string;
};

type AvatarCropModalProps = {
  open: boolean;
  file: File | null;
  onClose: () => void;
  onConfirm: (result: AvatarCropResult) => Promise<void> | void;
};

type Offset = { x: number; y: number };

type GestureState = {
  mode: "pan" | "pinch";
  startX: number;
  startY: number;
  startOffsetX: number;
  startOffsetY: number;
  startZoom: number;
  startDistance: number;
  startMidX: number;
  startMidY: number;
};

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const PREVIEW_SIZE = 640;
const PREVIEW_LARGE_INTERNAL = 192;
const PREVIEW_SMALL_INTERNAL = 80;
const OUTPUT_SIZE = 512;
const MAX_INPUT_BYTES = 5 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function getVisibleSize(image: HTMLImageElement, rotation: number): { width: number; height: number } {
  const rotated = rotation % 180 !== 0;
  return {
    width: rotated ? image.naturalHeight : image.naturalWidth,
    height: rotated ? image.naturalWidth : image.naturalHeight,
  };
}

function clampOffset(offset: Offset, image: HTMLImageElement, rotation: number, zoom: number): Offset {
  const visible = getVisibleSize(image, rotation);
  const baseScale = Math.max(1 / visible.width, 1 / visible.height);
  const scale = baseScale * zoom;
  const maxX = Math.max(0, (visible.width * scale - 1) / 2);
  const maxY = Math.max(0, (visible.height * scale - 1) / 2);
  return { x: clamp(offset.x, -maxX, maxX), y: clamp(offset.y, -maxY, maxY) };
}

function drawCover(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  zoom: number,
  rotation: number,
  offset: Offset,
) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const size = canvas.width;
  const visible = getVisibleSize(image, rotation);
  const baseScale = Math.max(1 / visible.width, 1 / visible.height);
  const scale = baseScale * zoom;
  const safeOffset = clampOffset(offset, image, rotation, zoom);

  context.save();
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.translate(size / 2 + safeOffset.x * size, size / 2 + safeOffset.y * size);
  context.rotate((rotation * Math.PI) / 180);
  context.scale(scale * size, scale * size);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(
    image,
    -image.naturalWidth / 2,
    -image.naturalHeight / 2,
    image.naturalWidth,
    image.naturalHeight,
  );
  context.restore();
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

function CloseGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}

export function AvatarCropModal({ open, file, onClose, onConfirm }: AvatarCropModalProps) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState<Offset>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  const busyRef = useRef(false);
  busyRef.current = busy;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const offsetRef = useRef(offset);
  offsetRef.current = offset;
  const rotationRef = useRef(rotation);
  rotationRef.current = rotation;
  const imageRef = useRef<HTMLImageElement | null>(null);
  imageRef.current = image;

  const dialogRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLCanvasElement>(null);
  const previewDarkLargeRef = useRef<HTMLCanvasElement>(null);
  const previewDarkSmallRef = useRef<HTMLCanvasElement>(null);
  const previewLightLargeRef = useRef<HTMLCanvasElement>(null);
  const previewLightSmallRef = useRef<HTMLCanvasElement>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<GestureState | null>(null);

  useEffect(() => {
    if (!open) return;
    setImage(null);
    setInputError(null);
    setActionError(null);
    setZoom(MIN_ZOOM);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
    setDragging(false);
    setBusy(false);
    pointersRef.current.clear();
    gestureRef.current = null;

    if (!file) return;
    if (!ALLOWED_TYPES.has(file.type)) {
      setInputError("فقط تصاویر JPG، PNG یا WebP مجاز است.");
      return;
    }
    if (file.size > MAX_INPUT_BYTES) {
      setInputError("حجم تصویر نباید بیشتر از ۵ مگابایت باشد.");
      return;
    }

    let cancelled = false;
    const objectUrl = URL.createObjectURL(file);
    const nextImage = new Image();
    nextImage.decoding = "async";
    nextImage.onload = () => {
      if (cancelled) return;
      if (!nextImage.naturalWidth || !nextImage.naturalHeight) {
        setInputError("تصویر انتخاب‌شده قابل خواندن نیست.");
        return;
      }
      setImage(nextImage);
    };
    nextImage.onerror = () => {
      if (!cancelled) setInputError("تصویر انتخاب‌شده قابل خواندن نیست.");
    };
    nextImage.src = objectUrl;

    return () => {
      cancelled = true;
      URL.revokeObjectURL(objectUrl);
    };
  }, [open, file]);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";
    document.body.classList.add("fx-sheet-open");
    const closeButton = dialog?.querySelector<HTMLElement>("[data-crop-close]");
    (closeButton ?? dialog)?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        if (!busyRef.current) onCloseRef.current();
        return;
      }
      if (event.key !== "Tab" || !dialog) return;
      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.getClientRects().length > 0);
      if (focusables.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !dialog.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
      document.body.classList.remove("fx-sheet-open");
      previousFocus?.focus?.();
    };
  }, [open]);

  useEffect(() => {
    if (!open || !image) return;
    const frame = window.requestAnimationFrame(() => {
      if (stageRef.current) drawCover(stageRef.current, image, zoom, rotation, offset);
      if (previewDarkLargeRef.current) drawCover(previewDarkLargeRef.current, image, zoom, rotation, offset);
      if (previewDarkSmallRef.current) drawCover(previewDarkSmallRef.current, image, zoom, rotation, offset);
      if (previewLightLargeRef.current) drawCover(previewLightLargeRef.current, image, zoom, rotation, offset);
      if (previewLightSmallRef.current) drawCover(previewLightSmallRef.current, image, zoom, rotation, offset);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, image, zoom, rotation, offset]);

  useEffect(() => {
    if (!open || !image) return;
    const canvas = stageRef.current;
    if (!canvas) return;
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (busyRef.current) return;
      const factor = event.deltaY < 0 ? 1.06 : 1 / 1.06;
      const nextZoom = clamp(zoomRef.current * factor, MIN_ZOOM, MAX_ZOOM);
      setZoom(nextZoom);
      setOffset((current) => clampOffset(current, image, rotationRef.current, nextZoom));
    };
    canvas.addEventListener("wheel", handleWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", handleWheel);
  }, [open, image]);

  const applyZoom = useCallback((nextZoom: number) => {
    const activeImage = imageRef.current;
    if (!activeImage) return;
    const clampedZoom = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM);
    setZoom(clampedZoom);
    setOffset((current) => clampOffset(current, activeImage, rotationRef.current, clampedZoom));
  }, []);

  const rotate = useCallback(() => {
    const activeImage = imageRef.current;
    if (!activeImage) return;
    const nextRotation = (rotationRef.current + 90) % 360;
    setRotation(nextRotation);
    setOffset((current) => clampOffset(current, activeImage, nextRotation, zoomRef.current));
  }, []);

  const reset = useCallback(() => {
    setZoom(MIN_ZOOM);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  }, []);

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!image || busy) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointersRef.current.size === 1) {
      gestureRef.current = {
        mode: "pan",
        startX: event.clientX,
        startY: event.clientY,
        startOffsetX: offsetRef.current.x,
        startOffsetY: offsetRef.current.y,
        startZoom: zoomRef.current,
        startDistance: 0,
        startMidX: event.clientX,
        startMidY: event.clientY,
      };
    } else if (pointersRef.current.size === 2) {
      const [first, second] = Array.from(pointersRef.current.values());
      if (first && second) {
        gestureRef.current = {
          mode: "pinch",
          startX: 0,
          startY: 0,
          startOffsetX: offsetRef.current.x,
          startOffsetY: offsetRef.current.y,
          startZoom: zoomRef.current,
          startDistance: Math.max(1, Math.hypot(first.x - second.x, first.y - second.y)),
          startMidX: (first.x + second.x) / 2,
          startMidY: (first.y + second.y) / 2,
        };
      }
    }
    setDragging(true);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!image || !pointersRef.current.has(event.pointerId)) return;
    pointersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const gesture = gestureRef.current;
    if (!gesture) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width) return;

    if (gesture.mode === "pinch" && pointersRef.current.size >= 2) {
      const [first, second] = Array.from(pointersRef.current.values());
      if (!first || !second) return;
      const distance = Math.max(1, Math.hypot(first.x - second.x, first.y - second.y));
      const midX = (first.x + second.x) / 2;
      const midY = (first.y + second.y) / 2;
      const nextZoom = clamp(gesture.startZoom * (distance / gesture.startDistance), MIN_ZOOM, MAX_ZOOM);
      const nextOffset = clampOffset(
        {
          x: gesture.startOffsetX + (midX - gesture.startMidX) / rect.width,
          y: gesture.startOffsetY + (midY - gesture.startMidY) / rect.width,
        },
        image,
        rotationRef.current,
        nextZoom,
      );
      setZoom(nextZoom);
      setOffset(nextOffset);
      return;
    }

    if (gesture.mode === "pan") {
      setOffset(
        clampOffset(
          {
            x: gesture.startOffsetX + (event.clientX - gesture.startX) / rect.width,
            y: gesture.startOffsetY + (event.clientY - gesture.startY) / rect.width,
          },
          image,
          rotationRef.current,
          gesture.startZoom,
        ),
      );
    }
  };

  const handlePointerEnd = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    pointersRef.current.delete(event.pointerId);
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (pointersRef.current.size === 0) {
      gestureRef.current = null;
      setDragging(false);
      return;
    }
    if (pointersRef.current.size === 1) {
      const remaining = Array.from(pointersRef.current.values())[0];
      if (remaining) {
        gestureRef.current = {
          mode: "pan",
          startX: remaining.x,
          startY: remaining.y,
          startOffsetX: offsetRef.current.x,
          startOffsetY: offsetRef.current.y,
          startZoom: zoomRef.current,
          startDistance: 0,
          startMidX: remaining.x,
          startMidY: remaining.y,
        };
      }
    }
  };

  const handleCanvasKeyDown = (event: ReactKeyboardEvent<HTMLCanvasElement>) => {
    if (!image || busy) return;
    const step = 0.05;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight" || event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const deltaX = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
      const deltaY = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
      setOffset((current) =>
        clampOffset(
          { x: current.x + deltaX, y: current.y + deltaY },
          image,
          rotationRef.current,
          zoomRef.current,
        ),
      );
    } else if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      applyZoom(zoomRef.current + 0.1);
    } else if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      applyZoom(zoomRef.current - 0.1);
    }
  };

  const handleSave = async () => {
    if (!image || busy) return;
    setBusy(true);
    setActionError(null);
    try {
      const output = document.createElement("canvas");
      output.width = OUTPUT_SIZE;
      output.height = OUTPUT_SIZE;
      drawCover(output, image, zoom, rotation, offset);
      const webpBlob = await canvasToBlob(output, "image/webp", 0.9);
      let blob = webpBlob && webpBlob.type === "image/webp" ? webpBlob : null;
      let extension = "webp";
      if (!blob) {
        blob = await canvasToBlob(output, "image/jpeg", 0.9);
        extension = "jpg";
      }
      if (!blob) throw new Error("ساخت تصویر پروفایل انجام نشد.");
      if (blob.size > MAX_OUTPUT_BYTES) throw new Error("حجم تصویر نهایی بیشتر از حد مجاز است.");
      await onConfirm({ blob, fileName: `avatar-${Date.now()}.${extension}` });
    } catch (error) {
      setActionError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const handleBackdropPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget && !busy) onClose();
  };

  if (!open || typeof document === "undefined") return null;

  const displayError = inputError ?? actionError;
  const zoomLabel = `${toPersianDigits(zoom.toFixed(1))}×`;
  const previewStyle = { "--avatar-preview-internal": `${PREVIEW_LARGE_INTERNAL}px` } as CSSProperties;

  return createPortal(
    <div className="avatar-crop-layer" onPointerDown={handleBackdropPointerDown}>
      <div
        ref={dialogRef}
        className="avatar-crop-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-busy={busy}
        tabIndex={-1}
      >
        <div className="avatar-crop-head">
          <div>
            <h2 id={titleId} className="avatar-crop-title">ویرایش تصویر پروفایل</h2>
            <p className="avatar-crop-subtitle">محدوده دایره‌ای همان چیزی است که در پروفایل نمایش داده می‌شود.</p>
          </div>
          <button
            type="button"
            className="avatar-crop-close"
            data-crop-close
            aria-label="بستن"
            onClick={() => !busy && onClose()}
            disabled={busy}
          >
            <CloseGlyph />
          </button>
        </div>

        {displayError ? (
          <div className="avatar-crop-error" role="alert">{displayError}</div>
        ) : null}

        <div className="avatar-crop-content">
          <div className="avatar-crop-stage">
            {image ? (
              <canvas
                ref={stageRef}
                className={`avatar-crop-canvas${dragging ? " is-dragging" : ""}`}
                width={PREVIEW_SIZE}
                height={PREVIEW_SIZE}
                tabIndex={0}
                role="img"
                aria-label="پیش‌نمایش برش تصویر؛ با کلیدهای جهت‌دار جابه‌جا کنید و با کلیدهای مثبت و منفی بزرگ‌نمایی کنید"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerEnd}
                onPointerCancel={handlePointerEnd}
                onLostPointerCapture={handlePointerEnd}
                onKeyDown={handleCanvasKeyDown}
              />
            ) : (
              <div className="avatar-crop-loading" role="status">
                {inputError ? "تصویر قابل نمایش نیست." : "در حال بارگذاری تصویر…"}
              </div>
            )}
            <div className="avatar-crop-stage-hint" aria-hidden="true">
              بکشید تا جابه‌جا شود • اسکرول یا دو انگشت برای بزرگ‌نمایی
            </div>
          </div>

          <div className="avatar-crop-controls">
            <div
              className="avatar-crop-previews"
              role="group"
              aria-label="پیش‌نمایش تصویر در تم تاریک و روشن"
              style={previewStyle}
            >
              <div className="avatar-crop-preview-card is-dark">
                <div className="avatar-crop-preview-row">
                  <canvas
                    ref={previewDarkLargeRef}
                    className="avatar-crop-preview is-large"
                    width={PREVIEW_LARGE_INTERNAL}
                    height={PREVIEW_LARGE_INTERNAL}
                    aria-hidden="true"
                  />
                  <canvas
                    ref={previewDarkSmallRef}
                    className="avatar-crop-preview is-small"
                    width={PREVIEW_SMALL_INTERNAL}
                    height={PREVIEW_SMALL_INTERNAL}
                    aria-hidden="true"
                  />
                </div>
                <span className="avatar-crop-preview-caption">تم تاریک • ۹۶ و ۴۰ پیکسل</span>
              </div>
              <div className="avatar-crop-preview-card is-light">
                <div className="avatar-crop-preview-row">
                  <canvas
                    ref={previewLightLargeRef}
                    className="avatar-crop-preview is-large"
                    width={PREVIEW_LARGE_INTERNAL}
                    height={PREVIEW_LARGE_INTERNAL}
                    aria-hidden="true"
                  />
                  <canvas
                    ref={previewLightSmallRef}
                    className="avatar-crop-preview is-small"
                    width={PREVIEW_SMALL_INTERNAL}
                    height={PREVIEW_SMALL_INTERNAL}
                    aria-hidden="true"
                  />
                </div>
                <span className="avatar-crop-preview-caption">تم روشن • ۹۶ و ۴۰ پیکسل</span>
              </div>
            </div>

            <div className="avatar-crop-zoom">
              <label className="avatar-crop-control-label" htmlFor={`${baseId}-zoom`}>بزرگ‌نمایی</label>
              <div className="avatar-crop-zoom-row">
                <button
                  type="button"
                  className="avatar-crop-step"
                  aria-label="کوچک‌نمایی"
                  onClick={() => applyZoom(zoom - 0.1)}
                  disabled={!image || busy || zoom <= MIN_ZOOM}
                >
                  −
                </button>
                <input
                  id={`${baseId}-zoom`}
                  className="avatar-crop-range"
                  type="range"
                  min={MIN_ZOOM}
                  max={MAX_ZOOM}
                  step={0.01}
                  value={zoom}
                  onChange={(event) => applyZoom(Number(event.target.value))}
                  disabled={!image || busy}
                />
                <button
                  type="button"
                  className="avatar-crop-step"
                  aria-label="بزرگ‌نمایی"
                  onClick={() => applyZoom(zoom + 0.1)}
                  disabled={!image || busy || zoom >= MAX_ZOOM}
                >
                  +
                </button>
                <span className="avatar-crop-zoom-value" aria-live="polite">{zoomLabel}</span>
              </div>
            </div>

            <div className="avatar-crop-actions-row">
              <button
                type="button"
                className="avatar-crop-secondary"
                onClick={rotate}
                disabled={!image || busy}
              >
                چرخش ۹۰°
              </button>
              <button
                type="button"
                className="avatar-crop-secondary"
                onClick={reset}
                disabled={!image || busy}
              >
                بازنشانی
              </button>
            </div>
          </div>
        </div>

        <div className="avatar-crop-footer">
          <button
            type="button"
            className="avatar-crop-btn"
            onClick={() => !busy && onClose()}
            disabled={busy}
          >
            انصراف
          </button>
          <button
            type="button"
            className="avatar-crop-btn is-primary"
            onClick={handleSave}
            disabled={!image || busy}
          >
            {busy ? "در حال ذخیره…" : "ذخیره تصویر"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

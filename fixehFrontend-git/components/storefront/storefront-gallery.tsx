"use client";

import { createPortal } from "react-dom";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatCount, resolveMediaUrl } from "@/lib/format";
import type { ClubImage } from "@/lib/types";
import { SmartImage } from "./storefront-image";
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon, ImageIcon } from "./storefront-icons";

type StorefrontGalleryProps = {
  images: ClubImage[];
  clubName: string;
  variant?: "hero" | "section";
};

const HERO_LIMIT = 5;

function useLightbox(images: { url: string; caption: string }[], onClose?: () => void) {
  const [index, setIndex] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const touchStartX = useRef<number | null>(null);

  const open = useCallback((nextIndex: number) => {
    restoreRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setIndex(nextIndex);
  }, []);

  const close = useCallback(() => {
    setIndex(null);
    onClose?.();
    const target = restoreRef.current;
    if (target) window.setTimeout(() => target.focus(), 0);
  }, [onClose]);

  const go = useCallback(
    (delta: number) => {
      setIndex((current) => {
        if (current === null || images.length === 0) return current;
        return (current + delta + images.length) % images.length;
      });
    },
    [images.length],
  );

  useEffect(() => {
    if (index === null) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const dialog = dialogRef.current;
    dialog?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        go(1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        go(-1);
      } else if (event.key === "Tab") {
        const focusable = dialog?.querySelectorAll<HTMLElement>("button:not([disabled])");
        if (!focusable || focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [index, close, go]);

  const lightbox =
    index !== null && images.length > 0 && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={dialogRef}
            className="sf-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={`تصاویر ${images[index]?.caption ?? ""}`}
            tabIndex={-1}
            onClick={close}
          >
            <div className="sf-lightbox-top" onClick={(event) => event.stopPropagation()}>
              <span className="sf-lightbox-counter" aria-live="polite">
                {formatCount(index + 1)} / {formatCount(images.length)}
              </span>
              <button type="button" className="sf-lightbox-btn" onClick={close} aria-label="بستن گالری">
                <CloseIcon size={20} />
              </button>
            </div>
            <div
              className="sf-lightbox-stage"
              onClick={(event) => event.stopPropagation()}
              onTouchStart={(event) => {
                touchStartX.current = event.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(event) => {
                if (touchStartX.current === null) return;
                const delta = (event.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
                touchStartX.current = null;
                if (Math.abs(delta) > 40) go(delta < 0 ? 1 : -1);
              }}
            >
              <button
                type="button"
                className="sf-lightbox-btn sf-lightbox-nav sf-lightbox-prev"
                onClick={() => go(-1)}
                aria-label="تصویر قبلی"
              >
                <ChevronRightIcon size={22} />
              </button>
              <figure className="sf-lightbox-figure">
                <SmartImage
                  key={images[index].url}
                  src={images[index].url}
                  alt={`${images[index].caption} — تصویر ${formatCount(index + 1)}`}
                  loading="eager"
                />
              </figure>
              <button
                type="button"
                className="sf-lightbox-btn sf-lightbox-nav sf-lightbox-next"
                onClick={() => go(1)}
                aria-label="تصویر بعدی"
              >
                <ChevronLeftIcon size={22} />
              </button>
            </div>
          </div>,
          document.body,
        )
      : null;

  return { index, open, close, go, lightbox };
}

export function StorefrontGallery({ images, clubName, variant = "section" }: StorefrontGalleryProps) {
  const validImages = useMemo(
    () =>
      images
        .map((image, position) => ({
          url: resolveMediaUrl(image.imageUrl),
          caption: `${clubName} — تصویر ${formatCount(position + 1)}`,
        }))
        .filter((image): image is { url: string; caption: string } => Boolean(image.url)),
    [images, clubName],
  );

  const sectionImages = validImages.length > HERO_LIMIT ? validImages.slice(HERO_LIMIT) : [];
  const heroLightbox = useLightbox(validImages);
  const sectionLightbox = useLightbox(sectionImages);

  if (validImages.length === 0) return null;

  if (variant === "hero") {
    const desktopImages = validImages.slice(0, HERO_LIMIT);
    const hiddenCount = validImages.length - desktopImages.length;
    const lightboxState = heroLightbox;
    return (
      <div
        className={`sf-hero-gallery count-${Math.min(validImages.length, HERO_LIMIT)}`}
        aria-label={`گالری تصاویر ${clubName}`}
      >
        {validImages.map((image, position) => {
          const isOverflowTrigger = position === HERO_LIMIT - 1 && hiddenCount > 0;
          return (
            <button
              key={`${image.url}-${position}`}
              type="button"
              className={`sf-gallery-tile sf-gallery-tile-${position + 1}${position >= HERO_LIMIT ? " is-swipable" : ""}`}
              onClick={() => lightboxState.open(position)}
              aria-label={`مشاهده تصویر ${formatCount(position + 1)} از ${formatCount(validImages.length)}`}
            >
              <SmartImage
                src={image.url}
                alt={image.caption}
                loading={position === 0 ? "eager" : "lazy"}
                fetchPriority={position === 0 ? "high" : undefined}
                sizes="(max-width: 900px) 100vw, 56vw"
              />
              {isOverflowTrigger ? (
                <span className="sf-gallery-more" aria-hidden="true">
                  <ImageIcon size={18} />
                  <span>+{formatCount(hiddenCount)}</span>
                </span>
              ) : null}
            </button>
          );
        })}
        {lightboxState.lightbox}
      </div>
    );
  }

  if (sectionImages.length === 0) return null;
  const lightboxState = sectionLightbox;
  return (
    <section id="gallery" className="sf-section sf-anchor" aria-labelledby="sf-gallery-title">
      <div className="sf-section-head">
        <div>
          <p className="sf-section-eyebrow">نگاه به باشگاه</p>
          <h2 id="sf-gallery-title" className="sf-section-title">
            تصاویر باشگاه
          </h2>
        </div>
        <span className="sf-count">{formatCount(sectionImages.length)} تصویر</span>
      </div>
      <div className={`sf-gallery-grid sf-gallery-grid-${Math.min(sectionImages.length, 6)}`}>
        {sectionImages.map((image, position) => (
          <button
            key={`${image.url}-${position}`}
            type="button"
            className="sf-gallery-cell"
            onClick={() => lightboxState.open(position)}
            aria-label={`بزرگ‌نمایی تصویر ${formatCount(position + 1)}`}
          >
            <SmartImage src={image.url} alt={image.caption} sizes="(max-width: 900px) 50vw, 25vw" />
          </button>
        ))}
      </div>
      {lightboxState.lightbox}
    </section>
  );
}

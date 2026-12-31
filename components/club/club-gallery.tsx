"use client";

import useEmblaCarousel from "embla-carousel-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatCount } from "@/lib/format";

/** اسلایدر در موبایل؛ در دسکتاپ تک‌عکس (cover) یا شبکه (grid). لمس عکس، نمای تمام‌صفحه را باز می‌کند. */
export function ClubGallery({ images, name, variant }: { images: string[]; name: string; variant: "cover" | "mosaic" }) {
  const [viewportRef, embla] = useEmblaCarousel({
    direction: "rtl",
    align: "start",
    breakpoints: { "(min-width: 768px)": { active: false } },
  });
  const [selected, setSelected] = useState(0);
  const [zoomed, setZoomed] = useState<number | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!embla) return;
    const onSelect = () => setSelected(embla.selectedScrollSnap());
    embla.on("select", onSelect).on("reInit", onSelect);
    return () => {
      embla.off("select", onSelect).off("reInit", onSelect);
    };
  }, [embla]);

  // دکمه برگشت مرورگر هم نمای تمام‌صفحه را می‌بندد.
  const isOpen = zoomed !== null;

  useEffect(() => {
    if (!isOpen) return;
    dialogRef.current?.showModal();
    const onPop = () => setZoomed(null);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [isOpen]);

  const open = useCallback((index: number) => {
    window.history.pushState(window.history.state, "");
    setZoomed(index);
  }, []);
  const close = () => window.history.back();
  const step = (delta: number) =>
    setZoomed((current) => (current === null ? null : (current + delta + images.length) % images.length));

  return (
    <div className={`fcb-slider is-${variant}${variant === "mosaic" ? ` has-${Math.min(images.length, 5)}` : ""}`}>
      <div className="fcb-slider-viewport" ref={viewportRef}>
        <ul className="fcb-slider-track">
          {images.map((src, index) => (
            <li key={`${src}-${index}`} className="fcb-slide">
              <button type="button" onClick={() => open(index)} aria-label={`بزرگ‌نمایی تصویر ${index + 1}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={`${name} - تصویر ${index + 1}`} loading={index === 0 ? "eager" : "lazy"} />
              </button>
            </li>
          ))}
        </ul>
      </div>
      {images.length > 1 ? (
        <>
          {variant === "cover" ? (
            <span className="fcb-slider-count">{formatCount(selected + 1)} از {formatCount(images.length)}</span>
          ) : null}
          <div className="fcb-slider-dots" aria-hidden="true">
            {images.map((src, index) => (
              <span key={`${src}-${index}`} className={index === selected ? "is-active" : ""} />
            ))}
          </div>
        </>
      ) : null}
      {variant === "mosaic" && images.length > 1 ? (
        <button type="button" className="fcb-btn fcb-all-photos" onClick={() => open(0)}>
          مشاهده همه {formatCount(images.length)} عکس
        </button>
      ) : null}
      {zoomed !== null ? (
        <dialog
          ref={dialogRef}
          className="fcb-lightbox"
          aria-label={name}
          onCancel={(event) => {
            event.preventDefault();
            close();
          }}
        >
          <button type="button" className="fcb-lightbox-close" onClick={close}>بستن</button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={images[zoomed]} alt={`${name} - تصویر ${zoomed + 1}`} />
          {images.length > 1 ? (
            <div className="fcb-lightbox-nav">
              <button type="button" onClick={() => step(-1)}>قبلی</button>
              <span>{formatCount(zoomed + 1)} از {formatCount(images.length)}</span>
              <button type="button" onClick={() => step(1)}>بعدی</button>
            </div>
          ) : null}
        </dialog>
      ) : null}
    </div>
  );
}

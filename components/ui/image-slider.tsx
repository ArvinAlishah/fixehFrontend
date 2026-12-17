"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { formatCount } from "@/lib/format";
import "./image-slider.css";

export type SliderImage = { src: string; alt: string; href?: string; caption?: string };

type ImageSliderProps = { images: SliderImage[]; label: string; ratio?: string };

export function ImageSlider({ images, label, ratio = "16 / 7" }: ImageSliderProps) {
  const track = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const count = images.length;

  function goTo(target: number) {
    const el = track.current;
    if (!el || count === 0) return;
    const next = (target + count) % count;
    // در صفحه‌ی راست‌به‌چپ scrollLeft منفی است
    const direction = getComputedStyle(el).direction === "rtl" ? -1 : 1;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: direction * next * el.clientWidth, behavior: reduce ? "auto" : "smooth" });
  }

  function handleScroll() {
    const el = track.current;
    if (!el || el.clientWidth === 0) return;
    setIndex(Math.round(Math.abs(el.scrollLeft) / el.clientWidth));
  }

  function handleKey(event: KeyboardEvent) {
    if (event.key === "ArrowLeft") { event.preventDefault(); goTo(index + 1); }
    if (event.key === "ArrowRight") { event.preventDefault(); goTo(index - 1); }
  }

  if (count === 0) return null;

  return (
    <section className="slider" aria-roledescription="carousel" aria-label={label} onKeyDown={handleKey}>
      <ul className="slider-track" ref={track} onScroll={handleScroll} style={{ ["--slider-ratio" as string]: ratio }} tabIndex={0} aria-label={`${label}؛ با کلیدهای جهت‌نما جابه‌جا شوید`}>
        {images.map((image, i) => (
          <li key={`${i}-${image.src}`} className="slider-slide" aria-roledescription="slide" aria-label={`${formatCount(i + 1)} از ${formatCount(count)}`}>
            {image.href ? (
              <a href={image.href} aria-label={image.alt}>
                <img src={image.src} alt={image.alt} loading={i === 0 ? "eager" : "lazy"} />
              </a>
            ) : (
              <img src={image.src} alt={image.alt} loading={i === 0 ? "eager" : "lazy"} />
            )}
            {image.caption ? <span className="slider-caption" aria-hidden="true">{image.caption}</span> : null}
          </li>
        ))}
      </ul>

      {count > 1 ? (
        <>
          <span className="slider-count" aria-hidden="true">{formatCount(index + 1)} / {formatCount(count)}</span>
          <button type="button" className="slider-btn slider-prev" onClick={() => goTo(index - 1)} aria-label="تصویر قبلی"><span className="dir-icon dir-icon-forward" aria-hidden="true">‹</span></button>
          <button type="button" className="slider-btn slider-next" onClick={() => goTo(index + 1)} aria-label="تصویر بعدی"><span className="dir-icon dir-icon-forward" aria-hidden="true">›</span></button>
          <div className="slider-dots">
            {images.map((_, i) => (
              <button key={i} type="button" className="slider-dot" aria-current={i === index} aria-label={`رفتن به تصویر ${formatCount(i + 1)}`} onClick={() => goTo(i)} />
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}

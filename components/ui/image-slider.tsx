"use client";

import Autoplay from "embla-carousel-autoplay";
import useEmblaCarousel from "embla-carousel-react";
import { useEffect, useState, type KeyboardEvent } from "react";
import { formatCount } from "@/lib/format";
import "./image-slider.css";

export type SliderImage = { src: string; alt: string; href?: string; caption?: string };

type ImageSliderProps = { images: SliderImage[]; label: string; ratio?: string };

export function ImageSlider({ images, label, ratio = "16 / 7" }: ImageSliderProps) {
  const count = images.length;
  const [plugins] = useState(() => [
    Autoplay({ delay: 4500, stopOnInteraction: false, stopOnMouseEnter: true, stopOnFocusIn: true }),
  ]);
  const [viewport, embla] = useEmblaCarousel({ direction: "rtl", loop: true }, plugins);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!embla) return;
    const update = () => setIndex(embla.selectedScrollSnap());
    // کاربری که حرکت کم را خواسته، پخش خودکار نمی‌بیند
    const stopIfReduced = () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) embla.plugins().autoplay?.stop();
    };
    update();
    stopIfReduced();
    embla.on("select", update).on("reInit", update).on("autoplay:play", stopIfReduced);
    return () => {
      embla.off("select", update).off("reInit", update).off("autoplay:play", stopIfReduced);
    };
  }, [embla]);

  function handleKey(event: KeyboardEvent) {
    if (event.key === "ArrowLeft") { event.preventDefault(); embla?.scrollNext(); }
    if (event.key === "ArrowRight") { event.preventDefault(); embla?.scrollPrev(); }
  }

  if (count === 0) return null;

  return (
    <section className="slider" aria-roledescription="carousel" aria-label={label} onKeyDown={handleKey}>
      <div className="slider-viewport" ref={viewport} dir="rtl" tabIndex={0} style={{ ["--slider-ratio" as string]: ratio }}>
        <ul className="slider-track">
          {images.map((image, i) => {
            const img = <img src={image.src} alt={image.alt} loading={i === 0 ? "eager" : "lazy"} />;
            return (
              <li key={`${i}-${image.src}`} className="slider-slide" aria-roledescription="slide" aria-label={`${formatCount(i + 1)} از ${formatCount(count)}`}>
                {image.href ? <a href={image.href} aria-label={image.alt}>{img}</a> : img}
                {image.caption ? <span className="slider-caption" aria-hidden="true">{image.caption}</span> : null}
              </li>
            );
          })}
        </ul>
      </div>

      {count > 1 ? (
        <>
          <span className="slider-count" aria-hidden="true">{formatCount(index + 1)} / {formatCount(count)}</span>
          <button type="button" className="slider-btn slider-prev" onClick={() => embla?.scrollPrev()} aria-label="تصویر قبلی">›</button>
          <button type="button" className="slider-btn slider-next" onClick={() => embla?.scrollNext()} aria-label="تصویر بعدی">‹</button>
          <div className="slider-dots">
            {images.map((_, i) => (
              <button key={i} type="button" className="slider-dot" aria-current={i === index} aria-label={`رفتن به تصویر ${formatCount(i + 1)}`} onClick={() => embla?.scrollTo(i)} />
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}

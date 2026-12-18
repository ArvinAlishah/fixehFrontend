"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { formatCount, formatPrice, formatRating } from "@/lib/format";
import { formatMatchDate, type OpenMatch } from "@/lib/matches";
import type { FeaturedCourt } from "@/lib/types";

function Rail<T>({ id, title, subtitle, items, empty, render, animateItems = false }: { id: string; title: string; subtitle: string; items: T[]; empty: string; render: (item: T, index: number) => React.ReactNode; animateItems?: boolean }) {
  const sectionRef = useRef<HTMLElement>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [hasEntered, setHasEntered] = useState(false);

  useEffect(() => {
    if (!animateItems) return;

    const section = sectionRef.current;
    if (!section) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion || typeof IntersectionObserver === "undefined") {
      setHasEntered(true);
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setHasEntered(true);
        observer.disconnect();
      }
    }, { threshold: 0.12, rootMargin: "0px 0px -24px 0px" });

    observer.observe(section);
    return () => observer.disconnect();
  }, [animateItems]);

  const move = (direction: -1 | 1) => ref.current?.scrollBy({ left: direction * Math.max(ref.current.clientWidth * .78, 280), behavior: "auto" });
  return <section ref={sectionRef} className={`fx-discovery-rail${animateItems ? ` fx-courts-rail${hasEntered ? " is-entered" : ""}` : ""}`} aria-labelledby={`${id}-title`}>
    <div className="fx-rail-head"><div><h2 id={`${id}-title`} className="fx-section-title">{title}</h2><p className="fx-rail-subtitle">{subtitle}</p></div>
      {items.length > 0 && <div className="fx-rail-controls"><button type="button" className="fx-rail-arrow" aria-label="موارد قبلی" onClick={() => move(1)}>‹</button><button type="button" className="fx-rail-arrow" aria-label="موارد بعدی" onClick={() => move(-1)}>›</button></div>}
    </div>
    {items.length ? <div ref={ref} className="fx-rail-track" role="region" aria-label={title} tabIndex={0}>{items.map((item, i) => <div className="fx-rail-item" key={`${id}-${i}`} style={(animateItems ? { "--fx-rail-index": i } : undefined) as CSSProperties | undefined}>{render(item, i)}</div>)}</div> : <p className="fx-rail-empty">{empty}</p>}
  </section>;
}

export function FeaturedCourtsRail({ courts }: { courts: FeaturedCourt[] }) {
  return <Rail id="courts" title="زمین‌های پدل" subtitle="زمین مناسب بازی بعدی‌ات را پیدا کن" items={courts} empty="فعلاً زمینی برای نمایش وجود ندارد." animateItems
    render={(court) => <Link className="fx-court-rail-card" href={`/courts/${court.id}`}>
      <div className="fx-court-rail-media">{court.imageUrl ? <Image src={court.imageUrl} alt="" fill sizes="(max-width: 640px) 82vw, 320px" /> : <div className="fx-court-rail-fallback">PADEL</div>}{court.isFeatured && <span className="fx-rail-featured">منتخب فیکسه</span>}</div>
      <div className="fx-rail-card-body"><div className="fx-rail-card-title-row"><h3>{court.name}</h3><span className="fx-rail-rating">★ {formatRating(court.averageRating)}</span></div><p className="fx-rail-card-meta">{court.clubName} · {court.cityName}</p><div className="fx-rail-card-footer"><strong>{formatPrice(court.hourlyRate)} <small>/ ساعت</small></strong><span>مشاهده زمین ←</span></div></div>
    </Link>} />;
}

export function OpenGamesRail({ matches, isLoading, hasError }: { matches: OpenMatch[]; isLoading: boolean; hasError: boolean }) {
  return <Rail id="open-games" title="بازی‌های باز" subtitle="به بازی‌های در حال تکمیل بپیوند" items={matches} empty={isLoading ? "در حال دریافت بازی‌های باز…" : hasError ? "بازی‌های باز در حال حاضر در دسترس نیستند." : "فعلاً بازی بازیِ بازی برای پیوستن ثبت نشده است."}
    render={(match) => <article className="fx-open-game-card"><div className="fx-open-game-top"><span className="fx-open-game-status">ظرفیت تکمیل نشده</span><span className="fx-open-game-spots">{formatCount(match.freeSpots)} جای خالی</span></div><h3>{match.title}</h3><p className="fx-open-game-location">{[match.clubName, match.cityName].filter(Boolean).join(" · ") || "مکان اعلام نشده"}</p><div className="fx-open-game-info"><span>◷ {formatMatchDate(match.startAt)}</span><span>سازنده: {match.creatorName} · ★ {formatRating(match.creatorRating)}</span></div><div className="fx-open-game-footer"><strong>{match.pricePerPlayer === null ? "هزینه نامشخص" : `${formatPrice(match.pricePerPlayer)} برای هر نفر`}</strong><Link href={`/matches/${match.id}`}>مشاهده و پیوستن ←</Link></div></article>} />;
}
